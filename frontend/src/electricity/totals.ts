/**
 * ELEC-ONE-PLACE-2790: the words beside the number of a building. The number is what the meter at the top measured; what the units measured, and the
 * difference, stand beside it. Without a meter at the top it is the sum of the units, and nothing stands beside it.
 */
import type { EnergyTotal } from '../api/electricity-totals';
import { tr } from '../i18n/msg/electricity';
import { fmtInt } from './format';

interface Place { top: boolean; several: boolean }
function said(t: EnergyTotal, has: Place): string {
  if (t.total === null) return '';
  if (t.of === 'units') return has.several ? tr('סכום היחידות') : t.late ? tr('סכום היחידות. המונה הראשי חובר באמצע התקופה') : has.top ? tr('סכום היחידות. המונה הראשי לא מדווח') : '';
  if (t.units === null) return '';
  // another building of the site has several main meters nobody placed: no difference can be said
  if (t.gap === null) return has.several ? tr('נמדד ביחידות {n}', { n: fmtInt(t.units) }) : '';
  // the difference of the two numbers as they are written, so the reader's own sum agrees
  const gap = Math.round(t.total) - Math.round(t.units);
  const n = fmtInt(t.units);
  return gap < 0 ? tr('נמדד ביחידות {n}, {g} יותר מהראשי', { n, g: fmtInt(-gap) }) : tr('נמדד ביחידות {n}, הפרש {g}', { n, g: fmtInt(gap) });
}

/** What stands under the number: what the units measured and the difference, or why the number is of the units. '' = nothing to add. A number stays on the line of its word. */
export const belowText = (t: EnergyTotal, has: Place): string => said(t, has).replace(/ (?=\d)/g, '\u00a0');
/** The same in one short line, for the summary of the control page: its height is taken from the table. The whole sentence is its hint. */
export function shortText(t: EnergyTotal, has: Place): string {
  if (!said(t, has)) return '';
  const n = fmtInt(t.units);
  const gap = Math.round(t.total ?? 0) - Math.round(t.units ?? 0);
  const text = t.of === 'units' ? (has.several ? tr('סכום היחידות') : t.late ? tr('סכום היחידות. הראשי חובר באמצע') : tr('סכום היחידות. הראשי לא מדווח'))
    : t.gap === null ? tr('ביחידות {n}', { n }) : gap < 0 ? tr('ביחידות {n}, {g} יותר מהראשי', { n, g: fmtInt(-gap) }) : tr('ביחידות {n}, הפרש {g}', { n, g: fmtInt(gap) });
  return text.replace(/ (?=\d)/g, '\u00a0');
}
/** What is not whole in it, beside the difference: a main meter whose units stand for it (another building of the site has one that measures), or that
 * stopped in the middle, and units without a number. */
export function lackText(t: EnergyTotal): string {
  if (t.of !== 'main' || t.gap === null) return '';
  const top = t.late ? tr('מונה ראשי חובר באמצע התקופה') : t.main === null ? tr('יש מונה ראשי שלא מדווח') : t.behind && t.main === t.total ? tr('המונה הראשי הפסיק לדווח') : '';
  const units = !t.units_missing ? '' : t.units_missing === 1 ? tr('אין נתון ממונה אחד') : tr('אין נתון מ־{n} מונים', { n: t.units_missing });
  return [top, units].filter(Boolean).join(' · ');
}

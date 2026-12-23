/**
 * ELEC-ONE-PLACE-2790: what a screen says of the use of a building. The number is what the meter at the top measured; what the units measured, and the
 * difference, stand beside it. Without a meter at the top it is the sum of the units, and nothing stands beside it.
 * ELEC-VIRTUAL-METER-2790: when the meter at the top does not report, its number is a dash, and the sum of the units stands under it as a virtual meter.
 */
import type { EnergyTotal, EnergyTotals } from '../api/electricity-totals';
import { tr } from '../i18n/msg/electricity';
import { fmtInt, fmtSince } from './format';

/** A sum of meters that nothing measured: its name, so that nobody takes it for a measurement, and what it is. */
export interface VirtualMeter { name: string; text: string; kwh: string }
export interface Said {
  /** The number; null = a dash. */
  value: number | null;
  /** What stands under it: what the units measured and the difference, or why the number is of the units, or why there is none. '' = nothing to add. */
  below: string;
  /** What is not whole in it, beside the difference. */
  lack: string[];
  virtual: VirtualMeter | null;
}

/** A number stays on the line of its word; after a comma the line may end. */
const tied = (s: string): string => s.replace(/([^,]) (?=\d)/g, '$1\u00a0');
/** A number stays on the line of its unit. */
const measured = (s: string): string => s.replace(/(\d) /g, '$1\u00a0');

function below(t: EnergyTotal, top: boolean, several: boolean): string {
  if (t.total === null) return '';
  if (t.of === 'units') return several ? tr('סכום היחידות') : top ? tr('סכום היחידות. הראשי חובר באמצע התקופה') : '';
  if (t.units === null) return '';
  // another building of the site has several main meters nobody placed: no difference can be said
  if (t.gap === null) return several ? tr('ביחידות {n}', { n: fmtInt(t.units) }) : '';
  // the difference of the two numbers as they are written, so the reader's own sum agrees
  const gap = Math.round(t.total) - Math.round(t.units);
  const n = fmtInt(t.units);
  return gap < 0 ? tr('ביחידות {n}, {g} יותר מהראשי', { n, g: fmtInt(-gap) }) : tr('ביחידות {n}, הפרש {g}', { n, g: fmtInt(gap) });
}

/** A main meter whose units stand for it (another building of the site has one that measures), or that stopped in the middle, and units without a number. */
function lack(t: EnergyTotal): string[] {
  if (t.of !== 'main' || t.gap === null) return [];
  const top = t.late ? tr('מונה ראשי חובר באמצע התקופה') : t.main === null ? tr('יש מונה ראשי שלא מדווח') : t.behind && t.main === t.total ? tr('המונה הראשי הפסיק לדווח') : '';
  const units = !t.units_missing ? '' : t.units_missing === 1 ? tr('אין נתון ממונה אחד') : tr('אין נתון מ־{n} מונים', { n: t.units_missing });
  return [top, units].filter(Boolean);
}

/** `t`: one period of `page`. */
export function saidOf(page: EnergyTotals, t: EnergyTotal): Said {
  const [top, several] = [page.main_ids.length > 0, page.reason === 'several_mains'];
  // only the main meter that does not report: several that nobody placed, or one connected in the middle, are said beside the sum
  if (t.total !== null && t.of === 'units' && top && !several && !t.late) {
    const kwh = measured(tr('{n} קוט״ש', { n: fmtInt(t.total) }));
    const since = page.main_silent_since;
    return { value: null, below: since ? tied(tr('הראשי לא מדווח מאז {t}', { t: fmtSince(since) })) : tr('הראשי לא מדווח'), lack: [], virtual: { name: tr('מונה וירטואלי'), text: measured(tr('סכום היחידות {n} קוט״ש', { n: fmtInt(t.total) })), kwh } };
  }
  return { value: t.total, below: tied(below(t, top, several)), lack: lack(t), virtual: null };
}
/** All of it in one line, for a hint. */
export const saidText = (s: Said): string => [s.below, ...s.lack, ...(s.virtual ? [s.virtual.name, s.virtual.text] : [])].filter(Boolean).join(' · ');

/** BILL-SAME-DAYS-WARN-2800: what the issue dialog says before a bill is issued, electricity and water: issued bills that already charge the same
 * meter for the same days, and steps of a meter that were not an ordinary reading. Pure text (unit-bill-same-days-2800.spec.ts); the markup is
 * before-issue.ts. */
import type { EnergyBeforeIssue } from '../api/generated/wire-consumption';
import { MONTH_NAMES, fmtRange } from './elec-format';
import { tr } from '../i18n/msg/electricity';

export type BeforeIssue = EnergyBeforeIssue;
type Item = BeforeIssue['billed'][number];
type Step = BeforeIssue['readings'][number];

/** More lines than these would make the dialog scroll: the rest is a number. */
const ROWS = 4;
const STEPS = 3;
/** Lines of each of the two when both are said together. */
export const BOTH = 2;

const day = (iso: string) => String(Number(iso.slice(8, 10)));
const month = (iso: string) => MONTH_NAMES[Number(iso.slice(5, 7)) - 1];
const who = (i: Item) => i.customer.name || i.account_name;
const unique = (list: string[]) => [...new Set(list)];

/** The days without their year: the dialog shows the period of the bill, and these days are inside it. */
function days(i: Item): { text: string; at: string } {
  if (i.from.slice(0, 4) !== i.to.slice(0, 4)) return { text: fmtRange(i.from, i.to), at: tr('ב־{days}', { days: fmtRange(i.from, i.to) }) };
  if (i.from.slice(0, 7) !== i.to.slice(0, 7)) {
    const p = { a: day(i.from), ma: month(i.from), b: day(i.to), mb: month(i.to) };
    return { text: tr('{a} ב{ma} עד {b} ב{mb}', p), at: tr('מ־{a} ב{ma} עד {b} ב{mb}', p) };
  }
  const text = i.from === i.to ? tr('{a} ב{m}', { a: day(i.from), m: month(i.from) }) : tr('{a} עד {b} ב{m}', { a: day(i.from), b: day(i.to), m: month(i.from) });
  return { text, at: tr('ב־{days}', { days: text }) };
}

interface BilledText {
  lead: string;
  rows: { id: string; who: string; number: string; days: string; meters: string }[];
  more: string;
  /** the formulas multiply the meter: nobody can tell a share from a whole */
  ratio: string;
}

export function billedText(items: Item[], medium: 'energy' | 'water', most = ROWS): BilledText {
  const meters = unique(items.flatMap((i) => i.meters.map((m) => m.name)));
  const ratio = !items.some((i) => i.multiplied)
    ? ''
    : medium === 'energy'
      ? tr('הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה. אפשר להעביר את היחס להגדרות המונה.')
      : tr('הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה.');
  if (items.length === 1 && meters.length === 1) {
    const i = items[0];
    return { lead: tr('המונה {meter} כבר חויב {at} אצל {who}, חשבון {no}.', { meter: meters[0], at: days(i).at, who: who(i), no: i.number ?? '' }), rows: [], more: '', ratio };
  }
  return {
    lead: meters.length === 1 ? tr('המונה {meter} כבר חויב בימים האלה ב־{n} חשבונות אחרים:', { meter: meters[0], n: unique(items.map((i) => i.bill_id)).length }) : tr('הימים האלה כבר חויבו בחשבונות אחרים:'),
    rows: items.slice(0, most).map((i) => ({
      id: `${i.bill_id}:${i.from}`, who: who(i), number: i.number ?? '', days: days(i).text, meters: meters.length === 1 ? '' : i.meters.map((m) => m.name).join(', '),
    })),
    more: items.length > most ? tr('ועוד {n}', { n: items.length - most }) : '',
    ratio,
  };
}

function stepText(s: Step, unit: string): string {
  const p = { meter: s.meter.name, day: tr('{a} ב{m}', { a: day(s.day), m: month(s.day) }), n: s.amount ?? '', unit };
  if (s.kind === 'reset') return tr('המונה {meter} התחיל מחדש ב־{day}. בקריאה הראשונה אחרי האיפוס נספרו {n} {unit}.', p);
  if (s.kind === 'uncounted') return tr('המונה {meter} קפץ ב־{day} ב־{n} {unit}. הקפיצה לא נספרה בחשבון.', p);
  if (s.kind === 'jump') return s.amount === null ? tr('המונה {meter} קפץ ב־{day}. הקפיצה נספרה בחשבון.', p) : tr('המונה {meter} קפץ ב־{day} ב־{n} {unit}. הקפיצה נספרה בחשבון.', p);
  return s.amount === null
    ? tr('המונה {meter} שלח ב־{day} קריאה נמוכה מהקודמת. היא עוד לא נספרה.', p)
    : tr('המונה {meter} שלח ב־{day} קריאה שגבוהה מהקודמת ב־{n} {unit}. היא עוד לא נספרה.', p);
}

/** Days whose readings were deleted already: nobody can say whether one of them was unusual. */
export const uncheckedText = (until: string): string =>
  tr('הימים עד {date} לא נבדקו לקריאות חריגות, כי הקריאות כבר נמחקו.', { date: tr('{a} ב{m}', { a: day(until), m: month(until) }) });

export function readingsText(steps: Step[], medium: 'energy' | 'water', most = STEPS): { rows: string[]; more: string } {
  const unit = medium === 'energy' ? tr('קוט״ש') : tr('מ״ק');
  return { rows: steps.slice(0, most).map((s) => stepText(s, unit)), more: steps.length > most ? tr('ועוד {n}', { n: steps.length - most }) : '' };
}

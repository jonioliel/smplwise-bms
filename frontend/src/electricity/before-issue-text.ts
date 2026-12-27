/** BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: what the issue dialog says before a bill is issued, electricity and water: issued bills that already charge the same
 * meter for the same days, and steps of a meter that were not an ordinary reading. Pure text (unit-bill-same-days-2800.spec.ts); the markup is
 * before-issue.ts. */
import type { EnergyBeforeIssue } from '../api/generated/wire-consumption';
import { MONTH_NAMES, f2, fmtDate, fmtDateTime, fmtRange, ilsOr, wholeMonth } from './elec-format';
import { tr } from '../i18n/msg/electricity';

export type BeforeIssue = EnergyBeforeIssue;
type Item = BeforeIssue['billed'][number];
type Step = BeforeIssue['readings'][number];
type Removed = BeforeIssue['removed'][number];
type Hours = BeforeIssue['unbilled_hours'][number];
export type Also = BeforeIssue['also'][number];
export type Payment = NonNullable<BeforeIssue['payments']>[number];
export type Medium = 'energy' | 'water';

/** More lines than these would make the dialog scroll: the rest is a number. */
const ROWS = 4;
const STEPS = 3;
const SMALL = 2;
/** of the bills that a correction changes, each with a key: there is one before this bill, and more only when its meters were of different customers */
const CHANGES = 1;
/** of issued bills that were made with another decision about a jump: the one before and the one after */
const ALSO = 2;
/** when other bills and readings are both there, with the reason below them */
export const BOTH = 2;

const day = (iso: string) => String(Number(iso.slice(8, 10)));
const month = (iso: string) => MONTH_NAMES[Number(iso.slice(5, 7)) - 1];
/** Of a bill of another building, whoever keeps one building is told the days alone (CUSTOMER-ROLE-BUILDING-2810). */
const who = (i: Item) => i.customer.name || i.account_name || tr('חשבון שאינו בהרשאה שלך');
const unique = (list: string[]) => [...new Set(list)];

/** The days without their year: the dialog shows the period of the bill, and these days are inside it. */
function days(i: Pick<Item, 'from' | 'to'>): { text: string; at: string } {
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

export function billedText(items: Item[], medium: Medium, most = ROWS): BilledText {
  const meters = unique(items.flatMap((i) => i.meters.map((m) => m.name)));
  const ratio = !items.some((i) => i.multiplied)
    ? ''
    : medium === 'energy'
      ? tr('הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה. אפשר להעביר את היחס להגדרות המונה.')
      : tr('הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה.');
  if (items.length === 1 && meters.length === 1) {
    const i = items[0];
    if (!i.number) return { lead: tr('המונה {meter} כבר חויב {at} בחשבון שאינו בהרשאה שלך.', { meter: meters[0], at: days(i).at }), rows: [], more: '', ratio };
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

export const dayText = (iso: string): string => tr('{a} ב{m}', { a: day(iso), m: month(iso) });
const stepWords = (s: Step, unit: string) => ({ meter: s.meter.name, day: dayText(s.day), n: s.amount ?? '', unit, count: s.count, days: days({ from: s.day, to: s.last_day }).text });

/** A pace that the meter keeps, far above its limit: the server keeps it an hour in Wh or ml, a person knows kW and litres an hour. */
const paceText = (s: Step, medium: Medium): string => {
  const n = Math.round((s.pace ?? 0) / 1000).toLocaleString('en-US');
  return medium === 'energy' ? tr('{n} קילוואט', { n }) : tr('{n} ליטר לשעה', { n });
};

/** BILL-SUBTRACTED-SILENT-2820: a meter that the formula takes off did not report until the end of the bill. Nobody knows how much is missing, only which way it is wrong. */
const SILENT = 'subtracted_silent';
/** And one whose first reading is after the beginning of the bill: what it measured before that is not known. */
const OPENING = 'subtracted_opening';
const mayBeHigh = (kind: string | undefined): boolean => kind === SILENT || kind === OPENING;
const silentText = (s: Step): string =>
  s.kind === OPENING
    ? tr('הצריכה של המונה {meter} יורדת מהחשבון הזה, אבל הקריאה הראשונה שלו היא מ־{at}. מה שהוא מדד לפני כן לא ידוע ולא ירד, ולכן ייתכן שהחשבון גבוה מדי. אם המונה הותקן באותו יום, אפשר להנפיק.', { meter: s.meter.name, at: fmtDateTime(s.at) })
    : s.count
    ? tr('המונה {meter} מוחסר בחשבון, והוא לא מדווח מאז {at}. מה שהוא מדד אחר כך עוד לא הוחסר, ולכן ייתכן שהחשבון גבוה מדי. כדאי להנפיק אחרי שהמונה ידווח שוב.', { meter: s.meter.name, at: fmtDateTime(s.at) })
    : tr('המונה {meter} מוחסר בחשבון, ועוד לא התקבלה ממנו אף קריאה. לא הוחסר ממנו דבר, ולכן ייתכן שהחשבון גבוה מדי. כדאי להנפיק אחרי שהמונה ידווח.', { meter: s.meter.name });
/** The same in the history of a bill: that it waits, and that it was issued all the same. */
export const silentWaits = (why: string[] | undefined): string => (why?.includes('meter_silent') ? tr('מונה שמוחסר בחשבון לא דיווח, לאישור') : '');
export const onlySilent = (readings: { kind?: string }[] | undefined): boolean => !!readings?.length && readings.every((r) => mayBeHigh(r.kind));

/** What was counted too much or too little is said of the meter. The bill of a meter that its formula takes off has it the other way round. */
const ofMeter = (s: Step, text: string): string => (s.subtracted && s.kind !== 'low_limit' && !mayBeHigh(s.kind) ? `${text} ${tr('המונה הזה מוחסר בחשבון.')}` : text);

type Stood = NonNullable<Step['stood']>;
const spanText = (d: Pick<Stood, 'first_day' | 'last_day' | 'days'>): string => {
  const p = { count: d.days, days: days({ from: d.first_day, to: d.last_day }).text };
  return d.days > 1 ? tr('{count} ימים ({days})', p) : d.days === 1 ? tr('יממה ({days})', p) : tr('כמה שעות ({days})', p);
};
/** METER-CATCH-UP-HOLD-2820: the number of the meter did not move for days, and then moved at once. What it ordinarily uses in them says whether this is their use; and what of it is from before this customer. */
function stoodText(s: Step, x: Stood, unit: string): string {
  const p = { ...stepWords(s, unit), usual: x.usual ?? '' };
  const said = [
    tr('המספר במונה {meter} לא השתנה {span}, וב־{day} נוספו {n} {unit} בבת אחת.', { ...p, span: spanText(x) }),
    x.fits
      ? tr('זו השלמה של הימים האלה: הכמות קרובה לצריכה הרגילה בהם, עד {usual} {unit}. היא נספרה בחשבון.', p)
      : x.usual === null
        ? tr('אין מספיק ימים קודמים להשוות אליהם. הכמות נספרה בחשבון.')
        : tr('בזמן כזה הוא מודד בדרך כלל עד {usual} {unit}. הכמות נספרה בחשבון.', p),
  ];
  if (x.before) {
    const b = { span: spanText(x.before), n: x.before.amount, unit };
    said.push(x.before.customer ? tr('חלק מהצריכה שייך ללקוח הקודם, מ־{span}: בערך {n} {unit} בחלוקה שווה.', b) : tr('חלק מהצריכה הוא מלפני תחילת החשבון, מ־{span}: בערך {n} {unit} בחלוקה שווה.', b));
  }
  return said.join(' ');
}

function stepText(s: Step, unit: string, medium: Medium): string {
  if (mayBeHigh(s.kind)) return silentText(s);
  const p = stepWords(s, unit);
  if (s.kind === 'low_limit') return tr('המגבלה של המונה {meter} כנראה נמוכה מדי: הוא מודד {pace}, הרבה מעליה. אם הצריכה נכונה, כדאי לתקן את המגבלה בהגדרות המונה.', { ...p, pace: paceText(s, medium) });
  if (s.kind === 'final_unclear') return tr('בהחלפת המונה {meter} ב־{day} לא נספרו {n} {unit}: הקריאה האחרונה לפני ההחלפה לא הייתה ברורה.', p);
  if (s.kind === 'final_above_limit') {
    return s.amount === null
      ? tr('בהחלפת המונה {meter} ב־{day} הקריאה הסופית לא נספרה: היא הייתה מעל מה שהמונה יכול למדוד.', p)
      : tr('בהחלפת המונה {meter} ב־{day} לא נספרו {n} {unit}: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד.', p);
  }
  if (s.kind === 'reset') return tr('המונה {meter} התחיל מחדש ב־{day}. בקריאה הראשונה אחרי האיפוס נספרו {n} {unit}.', p);
  if (s.kind === 'jump' && s.stood) return stoodText(s, s.stood, unit);
  if (s.count > 1 && s.amount !== null && s.kind === 'jump') return tr('המונה {meter} קפץ ב־{day} {count} פעמים, {n} {unit} בסך הכול. הקפיצות נספרו בחשבון.', p);
  if (s.count > 1 && s.kind === 'uncounted') return tr('המונה {meter} קפץ ב־{day} {count} פעמים, {n} {unit} בסך הכול. הקפיצות לא נספרו בחשבון.', p);
  if (s.kind === 'level_down') return s.count > 1
    ? tr('המונה {meter} ירד {count} פעמים ({days}), {n} {unit} בסך הכול. אם המספרים שלפני כן היו שגויים, נספרו בו עד {n} {unit} יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד.', p)
    : tr('המונה {meter} ירד ב־{day} ב־{n} {unit}. אם המספר שלפני כן היה שגוי, נספרו בו עד {n} {unit} יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד.', p);
  if (s.kind === 'uncounted') return tr('המונה {meter} קפץ ב־{day} ב־{n} {unit}. הקפיצה לא נספרה בחשבון.', p);
  if (s.count > 1 && s.kind === 'maybe_reset') return tr('המונה {meter} הראה {count} פעמים מספר נמוך וחזר לרמה שלו ({days}). אם הוא התאפס אז, חסרים עד {n} {unit} ממה שהוא מדד.', p);
  if (s.count > 1 && s.kind === 'overcounted') return tr('המונה {meter} הראה {count} פעמים מספרים שגויים וחזר לרמה שלו ({days}). נספרו בו עד {n} {unit} יותר ממה שהוא מדד.', p);
  if (s.kind === 'maybe_reset') return tr('המונה {meter} הראה ב־{day} מספר נמוך וחזר לרמה שלו. אם הוא התאפס אז, חסרים {n} {unit} ממה שהוא מדד.', p);
  if (s.kind === 'overcounted') return tr('המונה {meter} הראה מספרים שגויים וחזר לרמה שלו ב־{day}. נספרו בו עד {n} {unit} יותר ממה שהוא מדד.', p);
  if (s.kind === 'old_numbers') return s.count > 1
    ? tr('המונה {meter} הראה {count} פעמים מספרים שגויים או ישנים ({days}). הם לא נספרו בחשבון הזה, וכנראה הוא נכון. כדאי להשוות למספר שעל המונה לפני שמאשרים.', p)
    : tr('המונה {meter} הראה ב־{day} מספרים שגויים או ישנים. הם לא נספרו בחשבון הזה, וכנראה הוא נכון. כדאי להשוות למספר שעל המונה לפני שמאשרים.', p);
  if (s.kind === 'offset') return s.count > 1 ? tr('המונה {meter} קפץ ב־{day} {count} פעמים, {n} {unit} בסך הכול, ואחרי סוף התקופה חזר לרמה שלו. הקפיצות מקוזזות בחשבון הבא, ולכן אי אפשר להוריד אותן כאן.', p) : tr('המונה {meter} קפץ ב־{day} ב־{n} {unit}, ואחרי סוף התקופה חזר לרמה שלו. הקפיצה מקוזזת בחשבון הבא, ולכן אי אפשר להוריד אותה כאן.', p);
  if (s.kind === 'taken_twice') return s.count > 1 ? tr('המונה {meter} חזר לרמה שלו {count} פעמים ({days}), וקפיצות שכבר הורדו בחשבון קודם קוזזו שוב. חסרים {n} {unit} ממה שהוא מדד. תיקון של החשבון הקודם מחזיר אותם.', p) : tr('המונה {meter} חזר לרמה שלו ב־{day}, וקפיצה שכבר הורדה בחשבון קודם קוזזה שוב. חסרים {n} {unit} ממה שהוא מדד. תיקון של החשבון הקודם מחזיר אותם.', p);
  if (s.kind === 'climbed') return s.count > 1 ? tr('המונה {meter} עלה בבת אחת {count} פעמים ({days}), {n} {unit} בסך הכול, וסמוך לתקופת החשבון גם ירד. אם העליות שגויות, נספרו בו עד {n} {unit} יותר ממה שהוא מדד. כדאי לבדוק את המונה לפני ההנפקה.', p) : tr('המונה {meter} עלה ב־{day} בבת אחת ב־{n} {unit}, וסמוך לתקופת החשבון גם ירד. אם העלייה שגויה, נספרו בו עד {n} {unit} יותר ממה שהוא מדד. כדאי לבדוק את המונה לפני ההנפקה.', p);
  if (s.kind === 'jump') return s.amount === null ? tr('המונה {meter} קפץ ב־{day}. הקפיצה נספרה בחשבון.', p) : tr('המונה {meter} קפץ ב־{day} ב־{n} {unit}. הקפיצה נספרה בחשבון.', p);
  return s.amount === null
    ? tr('המונה {meter} שלח ב־{day} קריאה נמוכה מהקודמת. היא עוד לא נספרה.', p)
    : tr('המונה {meter} שלח ב־{day} קריאה שגבוהה מהקודמת ב־{n} {unit}. היא עוד לא נספרה.', p);
}

/** Days whose readings were deleted already: nobody can say whether one of them was unusual. */
export const uncheckedText = (until: string): string =>
  tr('הימים עד {date} לא נבדקו לקריאות חריגות, כי הקריאות כבר נמחקו.', { date: dayText(until) });

/** A step that stops nothing: a rise that is ordinary for this meter, or too small to change the bill. */
function smallText(s: Step, unit: string, medium: Medium): string {
  const p = stepWords(s, unit);
  if (s.kind === 'low_limit') return tr('המונה {meter} מודד {pace}, הרבה מעל המגבלה שלו. זה כבר אושר בחשבון קודם.', { ...p, pace: paceText(s, medium) });
  if (s.kind !== 'jump') return stepText(s, unit, medium);
  if (s.stood) return `${stoodText(s, s.stood, unit)} ${tr('אין צורך באישור.')}`;
  return s.count > 1
    ? tr('המונה {meter} עלה מהר מהמגבלה שלו {count} פעמים, {n} {unit} בסך הכול. הכול נספר בחשבון, ואין צורך באישור.', p)
    : tr('המונה {meter} עלה מהר מהמגבלה שלו ב־{day}, {n} {unit}. זה נספר בחשבון, ואין צורך באישור.', p);
}

const cut = <T>(steps: T[], most: number, text: (s: T) => string) => ({ rows: steps.slice(0, most).map(text), more: steps.length > most ? tr('ועוד {n}', { n: steps.length - most }) : '' });
export const unitOf = (medium: Medium) => (medium === 'energy' ? tr('קוט״ש') : tr('מ״ק'));

export const jumpText = (s: Step, medium: Medium): string => ofMeter(s, stepText(s, unitOf(medium), medium));
export const readingsText = (steps: Step[], medium: Medium, most = STEPS): { rows: string[]; more: string } => cut(steps, most, (s) => jumpText(s, medium));
/** False jumps that were taken off, here or by the bill before. */
export const removedText = (list: Removed[], medium: Medium): { rows: string[]; more: string } =>
  cut(list, STEPS, (r) => {
    const p = { n: r.amount, unit: unitOf(medium), jump: r.jump, meter: r.meter.name, day: dayText(r.day), no: r.bill ?? '' };
    return r.bill
      ? tr('בחשבון {no} הורדה קפיצה של המונה {meter} ב־{day}. מהחשבון הזה יורד החלק שלו, {n} {unit}.', p)
      : tr('הורדו {n} {unit}: קפיצה של {jump} במונה {meter} ב־{day}.', p);
  });

/** A correction adds just what this meter counted, and nothing else changes in that bill. One that was begun already is told apart: it has a key. */
const addsIt = (h: Hours, list: Hours[]): boolean => h.change !== null && !h.correction_id && Number(h.change) === Number(h.amount) && list.filter((x) => x.bill?.id === h.bill?.id).length === 1;

interface Changes {
  rows: string[];
  more: string;
  /** for each row, the correction of its bill that was begun already */
  drafts: ({ id: string; draft: string } | null)[];
}
/** UNBILLED-CHANGE-2820: `changes`, for each other bill what its correction does to it. Its formula may take a meter off, multiply it, or have two that cancel out. */
function changesText(list: Hours[], medium: Medium): Changes {
  const of = new Map(list.filter((h) => h.bill?.number && !addsIt(h, list)).map((h) => [h.bill!.id, h]));
  const drafts = [...of.values()].slice(0, CHANGES).map((h) => (h.correction_id ? { id: h.bill!.id, draft: h.correction_id } : null));
  return { drafts, ...cut([...of.values()], CHANGES, (h) => {
    const p = { no: h.bill!.number ?? '', n: (h.change ?? '').replace('-', ''), unit: unitOf(medium) };
    return h.change === null ? tr('כמה ישתנה חשבון {no} ייראה בתיקון שלו.', p)
      : !Number(h.change) ? tr('תיקון של חשבון {no} לא ישנה אותו.', p)
      : h.change.startsWith('-') ? tr('תיקון של חשבון {no} יוריד ממנו {n} {unit}.', p)
      : tr('תיקון של חשבון {no} יוסיף לו {n} {unit}.', p);
  }) };
}

/** TURNOVER-HOUR-REST-2810: hours of a quiet meter around a turnover. No bill has them: who left was billed until its last report, and who entered from his first hour. */
export const unbilledText = (list: Hours[], medium: Medium): { rows: string[]; more: string; changes: Changes } => {
  const changes = changesText(list, medium);
  // a list that is cut anyway leaves the height of a meter to the bill and its key
  return { changes, ...cut(list, changes.rows.length && list.length > SMALL ? 1 : SMALL, (h) => {
    const [from, to] = [fmtDateTime(h.from), fmtDateTime(h.to)];
    const p = { meter: h.meter.name, from, to: from.slice(0, 10) === to.slice(0, 10) ? to.slice(11) : to, n: h.amount ?? '', unit: unitOf(medium), no: h.bill?.number ?? '' };
    return h.bill && !h.bill.number
      ? tr('המונה {meter} מדד {n} {unit} מ־{from} עד {to}, והם לא בחשבון של אף אחד. אפשר לתקן את זה בחשבון שאינו בהרשאה שלך.', p)
      : h.bill && !addsIt(h, list)
      ? tr('המונה {meter} מדד {n} {unit} מ־{from} עד {to}, והם לא בחשבון של אף אחד.', p)
      : h.bill
      ? tr('המונה {meter} מדד {n} {unit} מ־{from} עד {to}, והם לא בחשבון של אף אחד. אפשר להוסיף אותם בתיקון של חשבון {no}.', p)
      : tr('המונה {meter} לא דיווח מ־{from} עד {to}. מה שנצרך בשעות האלה לא יהיה בחשבון של אף אחד. כדאי להנפיק אחרי שהמונה ידווח שוב.', p)
        + (h.subtracted ? ` ${tr('המונה הזה מוחסר בחשבון.')}` : '');
  }) };
};

/** BILL-JUMP-MIDNIGHT-2810: a jump is in two bills, and they were made with two decisions about it. What differs, which bill is to be corrected, and by how much it
 * will change. `issued`: of an issued bill; a draft may still be changed. */
function alsoLines(a: Also, medium: Medium, issued: boolean): string {
  const [j] = a.jumps;
  const amount = (x: string) => (medium === 'energy' ? f2(x) : x);
  const p = { meter: j.meter.name, day: dayText(j.day), no: a.bill?.number ?? '', n: a.jumps.length, unit: unitOf(medium), a: amount(j.here), b: amount(j.there ?? '0') };
  const what =
    a.jumps.length > 1 ? (a.bill ? tr('{n} קפיצות של מונים נספרו אחרת כאן ובחשבון {no}.', p) : tr('{n} קפיצות של מונים נמצאות גם בחשבון אחר, ושם הוחלט אחרת.', p))
    : j.there === null ? tr('הקפיצה של המונה {meter} ב־{day} נמצאת גם בחשבון אחר, ושם הוחלט אחרת.', p)
    : !Number(j.there) ? tr('הקפיצה של המונה {meter} ב־{day} הורדה כאן, ובחשבון {no} היא נספרה.', p)
    : !Number(j.here) ? tr('הקפיצה של המונה {meter} ב־{day} נספרה כאן, ובחשבון {no} היא הורדה.', p)
    : tr('מהקפיצה של המונה {meter} ב־{day} הורדו כאן {a} {unit}, ובחשבון {no} {b}.', p);
  const needs = a.needs === 'this' ? tr('ההחלטה שם מאוחרת יותר, ולכן צריך לתקן את החשבון הזה.') : issued ? tr('צריך לתקן גם אותו.') : tr('אם זה נשאר כך, צריך לתקן גם אותו.');
  const sums = { n: amount((a.change ?? '').replace('-', '')), unit: p.unit, was: ilsOr(a.total ?? ''), now: ilsOr(a.new_total ?? '') };
  const change =
    !a.bill ? (medium === 'energy' ? tr('מי שמנהל את חשבונות החשמל יכול לתקן.') : tr('מי שמנהל את חשבונות המים יכול לתקן.'))
    : a.change === null ? tr('כמה הוא ישתנה ייראה בתיקון.')
    : a.change.startsWith('-') ? tr('ירדו ממנו {n} {unit}, והסכום יהיה {now} במקום {was}.', sums)
    : tr('יתווספו לו {n} {unit}, והסכום יהיה {now} במקום {was}.', sums);
  return [what, needs, change, a.bill && !issued ? tr('אחרי ההנפקה אפשר לפתוח מכאן את התיקון שלו.') : ''].filter(Boolean).join(' ');
}
export const alsoText = (list: Also[], medium: Medium, issued: boolean): { rows: string[]; more: string } => cut(list, ALSO, (a) => alsoLines(a, medium, issued));
/** The key that opens the correction. */
export const alsoKey = (a: Also): string => (a.correction_id ? tr('לטיוטת התיקון') : a.needs === 'this' ? tr('תיקון החשבון הזה') : tr('תיקון חשבון {no}', { no: a.bill?.number ?? '' }));

/** BILL-VOID-AFTER-PAID-2820: bills for the same days that were marked as paid and voided since. A mark without a sum names the bill and never says that somebody paid;
 *  `received` is money that was written with its sum (BILL-PAID-AMOUNT-2830). */
export function paymentsText(list: Payment[], most = SMALL): { rows: string[]; more: string; so: string } {
  const lines = cut(list, most, (p) => {
    const said = { no: p.number, days: days(p).text, sum: ilsOr(p.total), date: fmtDate(p.on) };
    return p.received ? tr('על חשבון {no}, {days}, התקבלו {sum} עד {date}, ואחר כך הוא בוטל.', said) : tr('חשבון {no}, {days}, על סך {sum}, סומן כשולם ב־{date} ואחר כך בוטל.', said);
  });
  return { ...lines, so: list.length > 1 ? tr('התשלומים האלה לא מקוזזים כאן, והחשבון ידרוש את מלוא הסכום.') : tr('התשלום הזה לא מקוזז כאן, והחשבון ידרוש את מלוא הסכום.') };
}
/** Before the void of a bill that corrects a marked one: no bill in force will remember the payment. */
export const voidPaymentText = (p: Payment): string => p.received
  ? tr('על החשבון הזה כבר התקבלו {sum}, עד {date}. אחרי הביטול אף חשבון בתוקף לא יזכיר את התשלום, וחשבון חדש לאותם ימים ידרוש את מלוא הסכום. אם רק הסכום שגוי, עדיף לתקן.', { sum: ilsOr(p.total), date: fmtDate(p.on) })
  : tr('חשבון {no} על סך {sum} סומן כשולם ב־{date}, והחשבון הזה מתקן אותו. אחרי הביטול אף חשבון בתוקף לא יזכיר את התשלום, וחשבון חדש לאותם ימים ידרוש את מלוא הסכום. אם רק הסכום שגוי, עדיף לתקן.',
    { no: p.number, sum: ilsOr(p.total), date: fmtDate(p.on) });

/** The check of the payments failed, and a bill that corrects another one is about to be voided: silence would say that there is nothing to know. */
export const uncheckedPaymentText = (): string => tr('לא הצלחנו לבדוק אם החשבון שהחשבון הזה מתקן סומן כשולם. כדאי לבדוק את זה לפני הביטול.');

/** The bills beside an issued one could not be compared: said on its page, where the bills to correct are said. */
export const uncheckedAlsoText = (): string => tr('לא הצלחנו לבדוק אם בחשבון סמוך הוחלט אחרת על קפיצה של אותו מונה. כדאי לרענן את העמוד.');

/** The period of another bill: its month when it is one, otherwise its days. */
const periodText = (p: { from: string; to: string }): string => (wholeMonth(p.from, p.to) ? month(p.to) : fmtRange(p.from, p.to));
/** Why a draft waits, in the list of bills and on its page. */
export function waitsText(b: { waits_for?: 'billed_days' | 'meter_reading' | 'meter_limit' | 'meter_silent' | 'meter_climb' | 'part_measured' | 'previous_bill' | 'payment_marked' | 'auto_failed' | null; waits_for_period?: { from: string; to: string } | null }, medium: Medium): string {
  switch (b.waits_for) {
    case 'billed_days': return tr('מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר');
    case 'payment_marked': return tr('מחכה לאישור: על הימים האלה כבר סומן תשלום');
    case 'meter_limit': return tr('מחכה לאישור: המגבלה של אחד המונים כנראה נמוכה מדי');
    case 'meter_silent': return tr('מחכה לאישור: מונה שמוחסר בחשבון לא דיווח, וייתכן שהסכום גבוה מדי');
    case 'auto_failed': return tr('מחכה לאישור: בהפקה האוטומטית הייתה תקלה');
    case 'meter_climb': return medium === 'energy' ? tr('מחכה לאישור: ייתכן שנספר יותר מדי חשמל, בגלל עלייה פתאומית של מונה') : tr('מחכה לאישור: ייתכן שנספרו יותר מדי מים, בגלל עלייה פתאומית של מונה');
    case 'part_measured': return tr('מחכה לאישור: מונה אחד או יותר נמדד רק בחלק מהתקופה');
    case 'previous_bill': return b.waits_for_period ? tr('מחכה להנפקת החשבון של {period}', { period: periodText(b.waits_for_period) }) : tr('מחכה להנפקת החשבון הקודם');
    default: return tr('מחכה לאישור: בתקופה יש קריאה חריגה של מונה');
  }
}
export const smallSteps = (steps: Step[], medium: Medium): { rows: string[]; more: string } => cut(steps.filter((s) => s.kind !== 'climbed'), SMALL, (s) => ofMeter(s, smallText(s, unitOf(medium), medium)));
/** WATER-CLIMB-WARN-2810: a climb that a fall beside it makes doubtful. It stops nothing, and is said as a warning and not in the small lines. */
export const climbedText = (steps: Step[], medium: Medium): { rows: string[]; more: string } => readingsText(steps.filter((s) => s.kind === 'climbed'), medium, SMALL);
/** The event `climb_told`: a bill that was issued automatically with such a climb, in its history and as a warning on its page. */
export const climbToldText = (d: { meter?: string; kwh?: string; m3?: string; day?: string }, medium: Medium): string =>
  tr('החשבון יצא אוטומטית עם אזהרה: המונה {meter} עלה בבת אחת ב־{n} {unit} ב־{day}, וסמוך לתקופת החשבון גם ירד. כדאי לבדוק את המונה.', { meter: d.meter ?? '', n: (medium === 'energy' ? d.kwh : d.m3) ?? '', unit: unitOf(medium), day: d.day ? dayText(d.day) : '' });

/** What is said of a bill that was issued; `failed`: it corrects another one, and nobody could check. */
export type About = Pick<BeforeIssue, 'also' | 'payments' | 'also_unchecked'> & { failed?: boolean };
export async function aboutOf(b: { state: string; replaces_bill_id: string | null }, read: () => Promise<BeforeIssue>): Promise<About> {
  if (b.state !== 'issued' && b.state !== 'sent' && b.state !== 'paid') return { also: [] };
  try {
    return await read();
  } catch {
    return { also: [], failed: !!b.replaces_bill_id };
  }
}

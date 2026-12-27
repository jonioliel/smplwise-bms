/** METER-OPENING-READING-2830: what is counted because of a typed reading, said before it is saved. An amount far above the ordinary use of the meter, or
 * one that nobody can compare yet, is looked at once more: the first press shows it, the second saves. Nothing is refused here. */
import { html, nothing, type LitElement, type TemplateResult } from 'lit';
import type { EnergyReadingUse } from '../api/generated/wire-consumption';
import { tr } from '../i18n/msg/electricity';
import { fmtDateTime, fmtReading } from './format';

/** Whether the amount is shown before the save. A gap that is only divided is counted already, so it is asked about only when a part of it is unusual. */
export const asksFirst = (u: EnergyReadingUse | null | undefined): u is EnergyReadingUse => !!u && (u.unusual || (!u.divided && u.typical_daily_kwh === null));

/** The button is off while the answer is on its way and so loses the keyboard: the second press begins where the first one did. */
export async function keepKey(page: LitElement, button: string): Promise<void> {
  await page.updateComplete;
  const at = page.renderRoot.querySelector<LitElement>(button);
  await at?.updateComplete;
  if (document.activeElement === document.body) at?.shadowRoot?.querySelector('button')?.focus();
}

/** WATER-OPENING-READING-2830: why a reading counts nothing (`ManualPlan.reason` of the server); a reason that is not known here is left out. */
const WHY: Record<string, string> = {
  reported: tr('המונה דיווח בזמן הזה.'),
  outside_counter: tr('הקריאה לא מתאימה לקריאות שהמונה דיווח.'),
  no_counter_data: tr('אין במערכת קריאות של המונה סביב הזמן הזה.'),
  counter_events: tr('בזמן הזה היה איפוס או קפיצה במונה.'),
  implausible: tr('הקריאה גבוהה ממה שהמונה יכול למדוד.'),
  billed: tr('הזמן הזה כבר נמצא בחשבון שהונפק.'),
  already_measured: tr('הצריכה של הזמן הזה כבר נמדדה.'),
};
const withWhy = (said: string, reason: string | null): string => (reason && reason in WHY ? `${said} ${WHY[reason]}` : said);
/** Asked before the save, and nothing was stored. `explain` of the server's answer: whether the reason is said too (a setting of the bills). */
export const notKept = (reason: string | null, explain = true): string => withWhy(tr('הקריאה לא נשמרה, והחשבון לא השתנה.'), explain ? reason : null);
/** OPENING-READING-CORRECTED-2830: typed in a corrected bill, and another bill of the same days was issued: what to do, whatever the setting. */
export const alsoBilled = (other: { number: string | null }): string => (other.number
  ? tr('הקריאה לא נשמרה, והחשבון לא השתנה. הזמן הזה נמצא גם בחשבון {number} שהונפק. פתחו גם לו חשבון מתוקן, ואז הקלידו את הקריאה שוב.', { number: other.number })
  : tr('הקריאה לא נשמרה, והחשבון לא השתנה. הזמן הזה נמצא גם בחשבון אחר שהונפק. צריך לפתוח גם לו חשבון מתוקן, ואז להקליד את הקריאה שוב.'));
/** What the server says of a reading that was not saved: in its answer to the question, or in its refusal. */
export function whyNot(said: { reason?: unknown; explain?: unknown; other_bill?: unknown }): string {
  const other = said.other_bill as { number: string | null } | null | undefined;
  return other ? alsoBilled(other) : notKept(typeof said.reason === 'string' ? said.reason : null, said.explain !== false);
}
/** It was stored, and nothing is counted because of it. */
export const onlyKept = (reason: string | null, explain = true): string => withWhy(tr('הקריאה נרשמה להשוואה בלבד. הצריכה והחשבונות לא השתנו.'), explain ? reason : null);

/** Whether the opening reading of a meter is typed in this draft: it began later or has none, or it was typed and the draft corrects an issued bill. */
export const opensHere = (b: { state: string; replaces_bill_id?: string | null }, kind: string): boolean =>
  b.state === 'draft' && (kind === 'first_reading' || kind === 'none' || (kind === 'manual' && !!b.replaces_bill_id));

/** `bill`: all of it goes into the bill on the screen. */
export function readingUse(u: EnergyReadingUse | null | undefined, bill = false): TemplateResult | typeof nothing {
  if (!u || (u.divided && !u.unusual)) return nothing;
  const at = { v: fmtReading(u.kwh), from: fmtDateTime(u.from), to: fmtDateTime(u.to) };
  return html`<div data-reading-use=${u.unusual ? 'unusual' : u.typical_daily_kwh === null ? 'unknown' : 'ordinary'}>
    ${u.unusual ? html`<div><b>${tr('הצריכה הזאת גבוהה בהרבה מהרגיל במונה. בדקו את הקריאה שהקלדתם.')}</b></div>` : nothing}
    <div data-reading-use-amount>${u.divided ? tr('מ-{from} עד {to} ייספרו {v} קוט״ש. הסכום הכולל של הפער לא משתנה.', at)
      : bill ? tr('לחשבון יתווספו {v} קוט״ש, מ-{from} עד {to}.', at) : tr('לצריכת המונה יתווספו {v} קוט״ש, מ-{from} עד {to}.', at)}</div>
    <div>${u.typical_daily_kwh === null ? tr('עוד אין מספיק ימי מדידה כדי לדעת מה רגיל במונה הזה. בדקו שהמספר הגיוני.')
      : tr('הרגיל בזמן כזה: {e} קוט״ש. ביום: {d} קוט״ש.', { e: fmtReading(u.expected_kwh), d: fmtReading(u.typical_daily_kwh) })}</div></div>`;
}

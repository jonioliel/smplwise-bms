/**
 * SHIFT-AUTO-2670: the pure rules of the "send the summary automatically" card (shift/delivery-card.ts): what is still missing before it can
 * be turned on, the words of a message's state and reason, the line of the last result. No DOM, no network.
 */
import { reasonWords } from '../insights/model';
import { sh } from '../i18n/shift-handover';
import { dayMonthTimeText } from './day-format';
import { pageCount } from './shift-handover-logic';
import type { ShiftDeliveryConfig, ShiftDeliveryEdit, ShiftDeliveryLast, ShiftDeliveryRecipient, ShiftDeliveryRow, ShiftDeliveryView } from './shift-handover';

type Lang = 'he' | 'en';
/** Rows on one page of the card's sheets: nothing scrolls inside them. */
export const DELIVERY_ROWS = 6;

/** The setup with the unsaved edits on top. */
export function withEdits(saved: ShiftDeliveryConfig, edit: ShiftDeliveryEdit): ShiftDeliveryConfig {
  return { ...saved, ...edit };
}

/** What still stands in the way of turning it on, with the edits as they are on the screen (the server checks it again). */
export function missingOf(d: Pick<ShiftDeliveryView, 'problems' | 'email_ready'>, cfg: ShiftDeliveryConfig): ShiftDeliveryView['problems'] {
  const out: ShiftDeliveryView['problems'] = [];
  if (d.problems.includes('shift_off')) out.push('shift_off');
  if (!cfg.email_users.length && !cfg.whatsapp_users.length) out.push('no_recipients');
  if (cfg.email_users.length && !d.email_ready) out.push('email_not_configured');
  return out;
}

/** "olga, ben and 2 more": the chosen people by name, each once, whichever channel they were chosen for. */
export function chosenNames(people: readonly Pick<ShiftDeliveryRecipient, 'id' | 'name'>[], cfg: ShiftDeliveryConfig, max = 2, lang?: Lang): string {
  const ids = new Set([...cfg.email_users, ...cfg.whatsapp_users]);
  const names = people.filter((p) => ids.has(p.id)).map((p) => p.name);
  if (!names.length) return sh('dWhoNone', undefined, lang);
  const head = names.slice(0, max).join(', ');
  return names.length > max ? sh('dWhoMore', { names: head, n: names.length - max }, lang) : head;
}

/** A person added to or taken off one list. */
export function toggledIn(list: readonly string[], id: string, on: boolean): string[] {
  return on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
}

/** Why a message did not leave (or waits), in words: the shared delivery reasons, and the three that speak of the shift summary itself. */
export function deliveryWhy(reason: string | null, lang?: Lang): string {
  if (reason === 'not_permitted') return sh('dNoRight', undefined, lang);
  if (reason === 'shift_off') return sh('dMiss_shift_off', undefined, lang);
  if (reason === 'nothing_to_show') return sh('dNothing', undefined, lang);
  return reasonWords(reason, lang);
}

export type RowTone = 'ok' | 'warn' | 'bad' | '';
/** One person's message of the last shift: the state's key (worded by the shared `st_*` texts), its tone and the reason. */
export function rowView(r: Pick<ShiftDeliveryRow, 'status' | 'reason'>, lang?: Lang): { status: string; tone: RowTone; detail: string } {
  const sending = r.status === 'failed' && r.reason === 'claimed'; // taken by the pass this very moment: nothing has left yet
  if (sending) return { status: 'sending', tone: 'warn', detail: '' };
  return { status: r.status, tone: r.status === 'sent' ? 'ok' : r.status === 'failed' ? 'bad' : r.status === 'skipped' ? '' : 'warn', detail: deliveryWhy(r.reason, lang) };
}

/** "12.10 03:00 – 12.10 15:00" in the installation's zone. */
export function spanText(w: { from: string; to: string }, zone: string, lang: Lang): string {
  return `${dayMonthTimeText(w.from, { timeZone: zone, lang })} – ${dayMonthTimeText(w.to, { timeZone: zone, lang })}`;
}

/** What became of the last shift, in one line (without its span): the counts that are not zero, or why nothing was sent. */
export function outcomeText(last: Pick<ShiftDeliveryLast, 'outcome' | 'counts'>, lang?: Lang): string {
  if (last.outcome === 'nobody') return sh('dNobody', undefined, lang);
  if (last.outcome === 'already_sent') return sh('dAlready', undefined, lang);
  if (last.outcome === 'missed') return sh('dMissed', undefined, lang);
  const c = last.counts;
  const no = c.failed + c.skipped;
  return [c.sent ? sh('dSent', { n: c.sent }, lang) : '', c.waiting ? sh('dWaiting', { n: c.waiting }, lang) : '', no ? sh('dNotSent', { n: no }, lang) : ''].filter(Boolean).join(', ');
}

/** The rows of one page (1-based; a page past the end is the last one) and how many pages there are. */
export function pageOf<T>(rows: readonly T[], page: number, size = DELIVERY_ROWS): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, pageCount(rows.length, size));
  const at = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((at - 1) * size, at * size), page: at, pages };
}

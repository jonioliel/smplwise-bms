/**
 * CUSTOMERS-2790: a place that passed on, as a row on the card of each of its two customers. The window of the turnover closes; what is still
 * open in it goes on from here: the undo as long as the server lets it, the next customer of a place that was left empty, and the days of
 * whoever entered that no automatic run will bill. A card says its own side only, and the reason for "no" is the server's sentence.
 */
import { html, nothing } from 'lit';
import '../components/sw-icon';
import type { Turnover, TurnoverOpened } from '../api/generated/wire-customer-turnover';
import { addDays } from '../format/day-key';
import { tr } from '../i18n/msg/customer-turnover';
import { day, span } from './turnover-words';
import { own, placeText } from './words';

/** What the reader may go on with from a row; the server decides about the undo itself. */
export interface TurnCan {
  /** The next customer of an empty place: whoever may turn a place over. */
  next: boolean;
  /** A draft on an account of this kind. */
  bill: (medium: TurnoverOpened['medium']) => boolean;
}
export type TurnStep = { do: 'undo' | 'next'; turnover: Turnover } | { do: 'bill'; account: TurnoverOpened };

const waits = (t: Turnover): boolean => t.opened.some((o) => o.by_hand);
/** The last step of every place (the server lists the newest first); an older one stays while days of it wait for a bill. */
export function lastTurns(all: readonly Turnover[]): Turnover[] {
  const seen = new Set<string>();
  return all.filter((t) => {
    const at = t.place?.holding_id;
    if (!at) return true;
    const first = !seen.has(at);
    seen.add(at);
    return first || waits(t);
  });
}

export function turnedRow(t: Turnover, can: TurnCan, step: (s: TurnStep) => void) {
  const late = t.opened.filter((o) => o.by_hand);
  const empty = t.side === 'leaving' && !t.starts_on;
  const why = [...new Set(t.undo.why.map((w) => w.text))].join(' ');
  return html`<div class="well turned" role="listitem" data-turned=${t.id}><sw-icon name="history" size="18"></sw-icon>
    <div class="tx"><b>${tr('החלפה מיום {date}', { date: day(t.starts_on ?? addDays(t.ends_on, 1)) })}</b>
      <small>${[t.place ? placeText(t.place) : '', empty ? tr('עוד לא נבחר מי נכנס.') : '', t.undo.possible ? '' : why].filter(Boolean).join(' · ')}</small>
      ${late.map((o) => html`<small>${tr('אין עדיין חשבון לימים {span}: {name}.', { span: o.by_hand ? span(o.by_hand) : '', name: own(o.name) })}</small>`)}</div>
    <div class="keys">
      ${empty && can.next ? html`<button type="button" class="pill mini" data-turn-next @click=${() => step({ do: 'next', turnover: t })}>${tr('בחירת הלקוח הבא')}</button>` : nothing}
      ${late.filter((o) => can.bill(o.medium)).map((o) => html`<button type="button" class="pill mini" data-turn-bill=${o.account_id} @click=${() => step({ do: 'bill', account: o })}>${tr('יצירת טיוטה')}</button>`)}
      ${t.undo.possible ? html`<button type="button" class="pill mini danger" data-turn-undo @click=${() => step({ do: 'undo', turnover: t })}>${tr('ביטול ההחלפה')}</button>` : nothing}
    </div></div>`;
}

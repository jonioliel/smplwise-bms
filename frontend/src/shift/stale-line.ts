import { html } from 'lit';
import '../components/sw-button';
import '../components/sw-icon';
import { tr } from '../i18n/msg/shift-area';
import { clockIn, dm, todayIn } from './area-text';

/** "The data is from 14:05, no update", with its day when it is not today. */
export function staleText(zone: string, at: string): string {
  const day = todayIn(zone, Date.parse(at));
  return tr('הנתונים מ־{t}, אין עדכון.', { t: day === todayIn(zone) ? clockIn(zone, at) : `${dm(day)} ${clockIn(zone, at)}` });
}
/** What an action did, said after the page was read again: "done" never stands alone beside the state of before. */
export const doneText = (text: string, read: boolean): string => (read ? text : `${text} ${tr('המסך עוד לא התעדכן.')}`);
/** SHIFT-SCREENS-2820: a read that failed after the page was drawn stays said, until one succeeds. */
export const staleLine = (text: string, retry: () => void, urgent = false) => html`<div class="stale" role=${urgent ? 'alert' : 'status'} data-stale><sw-icon name="warning" size="18"></sw-icon><span>${text}</span><sw-button size="sm" icon="refresh" data-retry @click=${retry}>${tr('ניסיון נוסף')}</sw-button></div>`;

// SCREENS-FIX-A-2520 (SCR-06): an arm / disarm request of the home interface is followed to the panel's answer. The toast says
// "sent, waiting for the panel" until the device-action record is confirmed, failed or unknown (api/ha awaitAction - the same
// follow-up as the full alarm screen), and the panels are read again at each step. Only the newest request is followed.
import { awaitAction } from '../api/ha';
import { CODE_ERROR_LABEL, panelAction, type AlarmAction, type AlarmPanel } from '../api/alarm';
import { ApiError, describeError } from '../api/client';
import { answerLost } from '../api/physical-outcome';
import type { HomeHost } from './home-ext';
import { DISARM_ANSWER_MS } from './home-once';
import { alarmFollow, alarmFollowText, type AlarmFollow } from './home-v3-words';
import { tr } from '../i18n/msg/home';

let current: { stopped: boolean } | null = null;

export function followAlarmAction(h: HomeHost, rec: { id: string; status: string }, action: AlarmAction | string): void {
  if (current) current.stopped = true;
  const signal = { stopped: false };
  current = signal;
  const show = (f: AlarmFollow) => { if (!signal.stopped) h.toast(alarmFollowText(action, f)); };
  const first = alarmFollow(rec.status);
  show(first);
  void h.loadPanels();
  if (first !== 'pending' || !rec.id) return;
  void awaitAction(rec.id, () => undefined, signal)
    // still pending after the follow-up window: the panel did not answer in time - say so, never "armed"
    .then((a) => { const f = alarmFollow(a.status); show(f === 'pending' ? 'unknown' : f); })
    .catch(() => show('unknown'))
    .finally(() => { if (!signal.stopped) void h.loadPanels(); });
}

const onceKey = (p: AlarmPanel, action: string) => `${p.entity_id} ${action}`;

/** HOME-ONCE-2850: true when the same request of this panel is on its way - said in the words of a request that waits, and nothing is asked or sent again. */
export function alarmOnItsWay(h: HomeHost, p: AlarmPanel, action: AlarmAction | string): boolean {
  if (!h.once.busy(onceKey(p, action))) return false;
  h.toast(alarmFollowText(action, 'pending'));
  return true;
}

/** Every arm / disarm of the home interface: once for each press, and followed to the panel's answer. */
export function sendAlarm(h: HomeHost, p: AlarmPanel, action: AlarmAction, code?: string): void {
  h.ovl = null;
  if (alarmOnItsWay(h, p, action)) return;
  // FIX-FE4-2572 (FE4-07): a lost answer may hide a command the panel carried out - "not known", and the panels are read again
  const lost = () => {
    h.toast(tr('לא ידוע אם הפקודה בוצעה · בדקו את מצב הלוח לפני שליחה חוזרת'));
    void h.loadPanels();
  };
  void h.once.run(onceKey(p, action), () => panelAction(p.entity_id, action, { confirmed: true, code }), { late: lost, answerMs: action === 'disarm' ? DISARM_ANSWER_MS : undefined })
    .then((rec) => followAlarmAction(h, rec, action)) // SCR-06: "sent" until the panel confirms; confirmed / failed / unknown honestly
    .catch((err) => {
      if (answerLost(err)) lost();
      else h.toast(err instanceof ApiError && CODE_ERROR_LABEL[err.code] ? CODE_ERROR_LABEL[err.code] : describeError(err));
    });
}

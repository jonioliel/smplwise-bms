import { ApiError } from '../api/client';
import { mapAutomationError } from '../api/automations';
import { runNotSent, runOutcome } from '../api/physical-outcome';
import { tr } from '../i18n/msg/automation';

/**
 * FIX-FE3-2571 (deep review 2.57 third pass, FE3-02): what a "run now" press of a script or an automation says - the reading of the
 * scripts panel (FIX-FE2-2570 VD2-05 / FE2-04), shared by the automation drawer and the editor:
 *
 * - success (202): "the request was sent" - the devices' outcome is not known;
 * - no answer, a dropped connection, a time-out (504 `config_timeout` with `outcome: unknown` - the run may have started) or a 5xx: the
 *   amber "not known whether it ran - check on site", never a red failure and never the "the change may have been saved" sentence;
 * - a refusal (4xx, `not_sent` / `refused`): red, with its sentence.
 * - FIX-FE4-2572 (FE4-01): a run the server KNOWS was not sent (503 `ha_unavailable` / `bridge_not_paired` / `bridge_too_old`, marked
 *   `outcome: not_sent`) is a refusal too - red, with the server's own sentence (it says why: the bridge is not paired, ...).
 *
 * Nothing here sends anything, and no caller sends again on any of these answers.
 */
export type RunNote = { text: string; tone: 'ok' | 'warn' | 'error' };

export function runNote(kind: 'script' | 'automation', err?: unknown, opts: { conditions?: boolean } = {}): RunNote {
  if (err === undefined) {
    if (kind === 'script') return { text: tr('הבקשה להפעלת הסקריפט נשלחה'), tone: 'ok' };
    return { text: opts.conditions ? tr('הבקשה נשלחה · האוטומציה תופעל אם התנאים מתקיימים') : tr('הבקשה להפעלת האוטומציה נשלחה'), tone: 'ok' };
  }
  if (runOutcome(err) === 'unknown') {
    return { text: kind === 'script' ? tr('לא ידוע אם הסקריפט הופעל · בדקו במקום') : tr('לא ידוע אם האוטומציה הופעלה · בדקו במקום'), tone: 'warn' };
  }
  if (runNotSent(err) && err instanceof ApiError && err.body.user_message) return { text: err.body.user_message, tone: 'error' };
  return { text: mapAutomationError(err).message, tone: 'error' };
}

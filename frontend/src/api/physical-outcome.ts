import { ApiError } from './client';

/**
 * PHYSICAL-CONFIRM-2540 (deep review 2520, SCR-15 / SCR-18; improvement note 2): how a screen reads a physical command that did not
 * answer with success - an NVR alarm-output pulse, a device step of the automation test. The rule of the stations screen
 * (screens/wiskey-stations-actions.ts `failure()`), for the routes that do not carry a structured `details.outcome`:
 *
 * - `refused`: the server (or the device through it) said no before anything happened - a 4xx answer (permission, validation, the
 *   recorder's writes switch, "the NVR rejected the document"), a structured `details.outcome` of `not_sent` / `refused`, or the
 *   recorder refusing the account (`source_forbidden`). Shown as a plain failure, in red.
 * - `unknown`: everything else - a dropped connection, a time-out, a proxy error, a 5xx after the command may have left. Shown in
 *   amber as "unknown, check on site before sending again"; never as "failed" and never as "done".
 *
 * Nothing here retries anything (AGENTS.md: never queue or blindly retry physical commands).
 */
type PhysicalOutcome = 'refused' | 'unknown';

/** Error codes of a 5xx answer that still mean "refused, nothing was done" (services/nvr_write.py `_put`). */
const REFUSED_5XX = new Set(['source_forbidden']);

export function physicalOutcome(err: unknown): PhysicalOutcome {
  if (!(err instanceof ApiError)) return 'unknown'; // no answer at all (network, aborted): the command may have left
  const outcome = err.body?.details?.outcome;
  if (outcome === 'not_sent' || outcome === 'refused') return 'refused';
  if (outcome === 'unknown') return 'unknown';
  if (err.status >= 400 && err.status < 500) return 'refused';
  if (REFUSED_5XX.has(err.code)) return 'refused';
  return 'unknown';
}

/**
 * FIX-FE4-2572 (deep review 2.57 fourth pass, FE4-01): the answers of a scene / script / automation run after which the server KNOWS
 * nothing left the add-on - 503 `ha_unavailable`, `bridge_not_paired`, `bridge_too_old` (services/automation_ops.py `NOT_SENT_CODES`; a
 * run whose request may have left is the 504 `config_timeout` with `outcome: unknown`). The server marks them `outcome: not_sent`; an
 * answer of these three without any `outcome` (an add-on from before the mark) is read the same way. Everything else as physicalOutcome.
 */
const RUN_NOT_SENT_503 = new Set(['ha_unavailable', 'bridge_not_paired', 'bridge_too_old']);

/** True when a run's failure is one the server knows was not sent (shown in red with the server's own sentence). */
export function runNotSent(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  const outcome = err.body?.details?.outcome;
  if (outcome === 'not_sent') return true;
  return outcome === undefined && err.status === 503 && RUN_NOT_SENT_503.has(err.code);
}

/** physicalOutcome for the run routes: a "not sent" answer (runNotSent) is a refusal, never "not known whether it ran". */
export function runOutcome(err: unknown): PhysicalOutcome {
  return runNotSent(err) ? 'refused' : physicalOutcome(err);
}

/**
 * FIX-FE4-2572 (FE4-07): the answer of a command was lost - no answer at all (a dropped connection, a time-out), an answer that is not
 * the server's error model (a proxy's 5xx page: `http_<status>`), or the server's own `outcome: unknown`. The command may have reached
 * the device, so the screen says "not known whether it was done", never the generic connection sentence and never "failed". The
 * server's own 5xx answers of the alarm routes (`bridge_not_paired`, `code_unreadable`, ...) are refusals before anything was sent.
 */
export function answerLost(err: unknown): boolean {
  if (!(err instanceof ApiError)) return true;
  if (err.body?.details?.outcome === 'unknown') return true;
  return err.status >= 500 && err.code.startsWith('http_');
}

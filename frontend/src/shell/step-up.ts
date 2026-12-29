import { setStepUpHandler, type StepUpDetails } from '../api/client';

/**
 * MFA-STEPUP-TRAIN-2490 slice 2: the shell's answer to the server's step-up gate. Every API call goes through api/client.ts; a 403
 * `step_up_required` from the central gate lands here, the code dialog (components/sw-step-up-dialog.ts, a lazy chunk - most sessions
 * never need it) asks for the current authenticator code, and a true answer makes the client send the original request once more.
 * Several requests refused at the same moment share ONE dialog and its answer. Installed once at boot, on both channels (the gate
 * also covers the local channel when `security.step_up_local` is on).
 */
/** Fired on window after a proof was recorded (the settings line "confirmed until ..." reads it again). */
export const STEP_UP_VERIFIED = 'sw-step-up-verified';

/**
 * CLIENT-RESILIENCE-2540 (review SCR-23 / FC-12): requests refused at the same moment share one dialog only when they were refused for
 * the SAME action (two saves of settings: one confirmation). A refusal for another action - or any once-action, whose proof is good
 * for exactly one call - waits for the open dialog to finish and then gets its own, worded for it; it is never answered by a dialog
 * that named something else.
 * FIX-SA3-2571 (review 6 R6SM-03): a proof good for ONE request (the phone key or a phone approval for a named action, the alarm
 * code, a 0-minute window) is spent by the first request that shared the dialog; every other request of that dialog then gets its own
 * confirmation (queued, one at a time) instead of a second refusal shown as a failure. Fail-closed stays: a cancel answers false.
 */
type Answer = { ok: boolean; singleUse: boolean };
const open = new Map<string, Promise<Answer>>();
/** HOME-ONCE-2850: a person is being asked to confirm who they are, so the request that asked for it is not waiting for the server. */
export const stepUpOpen = (): boolean => open.size > 0;
let queue: Promise<unknown> = Promise.resolve();
let onceSeq = 0;

function keyOf(details: StepUpDetails): string {
  return details.once ? `once:${++onceSeq}` : `action:${typeof details.action === 'string' ? details.action : ''}`;
}

/** The address the request was refused on ('' without a page - unit specs under node). */
function here(): string {
  try {
    return location.hash;
  } catch {
    return '';
  }
}

const NO: Answer = { ok: false, singleUse: false };

function start(key: string, details: StepUpDetails): Promise<Answer> {
  const at = here();
  const answer: Promise<Answer> = queue
    // FIX-FE2-2570 (review FE2-03): a refusal that waited behind another dialog belongs to the screen it came from - when the address
    // changed meanwhile, its dialog never opens and nothing is sent (as the open dialog's own SCR-23 route cancel)
    .then(() => (here() === at ? import('../components/sw-step-up-dialog').then((m) => m.stepUpDialogProof(details)) : NO))
    .catch(() => NO)
    .finally(() => {
      open.delete(key);
    });
  open.set(key, answer);
  queue = answer.catch(() => NO);
  return answer;
}

function askStepUp(details: StepUpDetails): Promise<boolean> {
  const key = keyOf(details);
  const known = open.get(key);
  // R6SM-03: joined an open dialog - its single-use proof goes to the first request, this one asks for its own
  if (known) return known.then((a) => (a.ok && a.singleUse ? start(`own:${++onceSeq}`, details).then((b) => b.ok) : a.ok));
  return start(key, details).then((a) => a.ok);
}

export function installStepUp(): void {
  setStepUpHandler(askStepUp);
}

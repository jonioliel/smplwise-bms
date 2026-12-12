import type { HaActionRecord } from '../api/ha';
import type { DoorOutcome } from '../api/door-result';

/**
 * PHYSICAL-CONFIRM-2540 (deep review 2520, SCR-18): the pure rules of the automation "device test" (automation-ext-dialogs.ts
 * `<kav-device-test>`), with no DOM so a Node unit spec pins them.
 *
 * A step (or the restore at the end) sends one device action per device. The 202 answer is a record that can still be `pending`; the
 * dialog follows it (api/ha `awaitAction`) and reads where it ended:
 *   confirmed            -> done     (the device reported the new state; "sent" when the device reports nothing - `confirmation: none`)
 *   failed / denied      -> error    (refused or failed: said in red, with the reason)
 *   unknown / pending    -> unknown  (no state report in the follow-up window: amber, "check on site" - never "done", never "failed")
 * A thrown error is `error` when the server refused before anything happened, else `unknown` (api/physical-outcome.ts).
 *
 * SMALL-FIXES-2631 (DOOR-RESULT-2630 known limit): a WisKey door opened through the door path is read by the shared door levels
 * (api/door-result.ts) - `completed` / `accepted` are done (the success mark), `received` is `sent`: neutral, never the success mark or
 * the success colour (AKUVOX-UNLOCK-2621 review H1: "the command was received" only), and an unknown outcome is never done.
 */
export type DeviceOutcome = 'done' | 'sent' | 'unknown' | 'error';

export function recordOutcome(r: Pick<HaActionRecord, 'status'>): DeviceOutcome {
  if (r.status === 'confirmed') return 'done';
  if (r.status === 'failed' || r.status === 'denied') return 'error';
  return 'unknown';
}

/** SMALL-FIXES-2631: a door's result (api/door-result.ts `DoorResult.outcome`) as the dialog's outcome - the success mark only for
 * `completed` / `accepted`; `received` neutral; `unknown` amber; a refusal or "not sent" an error. REVIEW-FIXES-2631 M1 (merged in
 * RELEASE-2631-ALL): `relay_not_restored` (the station acknowledged, the relay did not read back at rest) is amber on every door surface,
 * so here the amber step too, with the door's own words ("... בדקו שהדלת נעולה") - never the success mark, never a red refusal. */
export function doorStepOutcome(outcome: DoorOutcome): DeviceOutcome {
  switch (outcome) {
    case 'completed':
    case 'accepted':
      return 'done';
    case 'received':
      return 'sent';
    case 'unknown':
    case 'relay_not_restored':
      return 'unknown';
    default:
      return 'error'; // refused / not_sent
  }
}

const RANK: Record<DeviceOutcome, number> = { done: 0, sent: 1, unknown: 2, error: 3 };

/** The outcome of a step over all its devices: the worst one (one refused device makes the step an error; one unknown, unknown; one
 * door that only reports "received", neutral - never the success mark). */
export function worstOutcome(all: readonly DeviceOutcome[]): DeviceOutcome {
  return all.reduce<DeviceOutcome>((w, o) => (RANK[o] > RANK[w] ? o : w), 'done');
}

/** Whether every device of a restore took its command: `done`, or a door that reports only "received" (`sent` - the command reached
 * the station; there is nothing more to put back, and nothing about it is shown as done). */
export function restoreSettled(o: DeviceOutcome): boolean {
  return o === 'done' || o === 'sent';
}

/** Whether the next device of the same step is still sent: only after a device that did not refuse (an error stops the step). */
export function continueAfter(o: DeviceOutcome): boolean {
  return o !== 'error';
}

/** A step that sends a sensitive action (a lock, an alarm panel, a siren) runs only from its own confirmation - one per press. */
export function needsConfirm(step: { sensitive: boolean; entity_ids: readonly string[] }): boolean {
  return step.sensitive && step.entity_ids.length > 0;
}

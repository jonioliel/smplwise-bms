# SHIFT-RISE-2820 - whoever got the warning gets the danger when the shift cannot be reached

For 2.82. No migration, no new setting, no new text.

## The fault

An alert opens as a warning and goes to everybody it concerns. Minutes later it becomes critical, and a shift takes it. When the shift, its backup and the managers
cannot be reached, the alert has to go to everybody it would have gone to without a team. Whoever had got the warning was counted as already told, so nobody got the
danger, by push or by WhatsApp. It is a fault of the shift layer, which is new in 2.82.

WhatsApp had a second one of the same kind. It counts the steps that a person was sent. A person on duty who had been called for the warning (an alert type may
escalate as a warning too) was not called for the danger: the first step of the shift looked like the step they had got.

## What changed

- When a shift takes an alert, `shift_alerts.after_row` is the last delivery row that the alert has at that moment. It was 0. Only what is sent after it counts as told.
  The column has meant this from the start, and was already moved when the steps begin again.
- `plan_json` keeps the same number as `from_row`. It does not move when the steps begin again.
- Whoever has only the warning, and is not of the shift, its backup, or a manager, does not stop the steps any more: their acknowledge marks the alert as read. It is
  the rule of every alert of a shift, that only a person the alert woke stops it.
- The dispatches of the shift carry it as `after` when it is not 0, and WhatsApp counts only the rows after it.

## Not changed

- An alert that is critical from the start has no earlier row. Its dispatches are the same as before.
- The order of the steps, their times, and who is on duty.
- The same dispatch, run again after a restart, does not send WhatsApp a second time to whoever got everything the first time.
- Number, consent, permission, snooze, quiet hours and the limits of WhatsApp.
- An alert that somebody acknowledged as a warning: whether it goes to the shift is a separate question (ALERTS-REACH-2820, section 4).

## An alert rule

A rule that fires again on the same target within five minutes folds into its alert, and can raise it like any other. After five minutes the warning is closed
(`superseded`, without a message) and a critical alert opens. It goes out as new, also when somebody snoozed the warning.
A rule never says that it ended, so an acknowledge closes its warning at once, and the next one is new also within the five minutes. This was so before.

## With WA-RISE-2820

Nobody of the shift can be reached at the very moment of the rise: the ordinary dispatch of the rise goes to everybody at once. WhatsApp used to skip it for
30 minutes. That part is fixed in WA-RISE-2820; push does not depend on it.

# SCHEDULE-ONCE-MISSED-2870: a schedule on a place that runs once, and an hour that Arx missed

Decision of the owner, 30.12.2026 (question 28, option b). It changes one rule of `SCHEDULE-AREA-TARGET-2850`.

## The rule
- A schedule on a place that runs once, whose hour came while Arx was disconnected, is done when Arx is back within ten minutes of the hour, like a schedule that repeats. This holds
  also when it is gone or off by then and Arx cannot tell whether the scheduler did that after the slot or a person did it on the home platform.
- After ten minutes it is not done, and the managers get the notice that every late run has.
- It is done once. The run is written down by its planned start before anything is sent, so a second look, a later disconnection or a message that comes after all does nothing.
- A schedule that a person deleted or turned off through Arx is never made up for:
  - a delete or a turn off that was asked before the hour and did not fail;
  - one that was asked after the hour, whatever came of it: the scheduler may have been the one that was first;
  - one that was asked when the schedule was gone or off already. The answer is as before ("not found", or nothing to change), and Arx remembers what was asked, when the person could
    have changed the schedule while it was there;
  - it is looked at again right before the act.
- A schedule that was gone or off before its hour, as far as Arx saw, is not made up for.

## Where
`services/schedule_target_order.py` (`once`, `stopped`, `note_stopped`), `services/schedule_target_events.py` (`_missed`, `_stopped`, `_make_up`), `services/schedule_ops.py` (`delete`,
`set_enabled`). No migration, no change of the wire, no new text. The result `unsure` and its two texts stay, for rows that were written before.

## Tests
`tests/test_schedule_area_target_order_2850.py`: every test whose name starts with `test_once`, and `test_a_schedule_that_was_turned_on_again_outside_arx_is_still_made_up_for`.

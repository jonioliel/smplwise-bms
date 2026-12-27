# SHIFT-FOLLOWUPS-2850 - the screens of what the shift area left

Version 2.83, together with its server (`SHIFT-FOLLOWUPS-2830`). Branch `local/SHIFT-FOLLOWUPS-2830` on 2.82 (`f3f1d15f65`): the eight server commits of `pilot/SHIFT-FOLLOWUPS-2830` and the two of
`pilot/SHIFT-REMIND-SCREENS-2850`, moved one by one. The server rules are in `SHIFT-FOLLOWUPS-2830.md`. No migration and no new permission.

| Where | What |
| --- | --- |
| Settings of the shift, teams | A switch: a worker without a right to the maintenance hears the reminders of the own team (`tasks.remind_workers`, on) |
| The same | A number: open requests to swap for a worker (`swaps.max_open`, 10, 1 to 100) |
| One slot, for who can change it | "The date is more than a year from today" before the save and after it. Before, it stands in place of the line about the history, so the dialog of a phone is not higher. Never a refusal |
| A new swap | 409 `shift_swap_limit` is said in the dialog, which stays open with what was chosen and written |

- Below 1200 px "Who can end a shift" moved from the tab of the teams to the tab of the events, beside who writes and who closes them. With the two new rows the tab of the teams scrolled on a
  phone (2 px in Hebrew, 66 px in English). On a wide screen nothing moved.
- With the two new rows the cards of a wide screen fill 900 px. What somebody else saved meanwhile stood above them, and the page scrolled (932 px, and 1000 px with a choice). On a
  window up to 1088 px high it now stands in place of the cards, as it already did below 1200 px of width; they are back after the last choice or after "continue".
- Each setting is saved alone: only what was changed on the page is sent (LOST-EDITS-2820). A server without the two fields shows no row for them.
- The line "somebody without permission for the maintenance sees the task and gets no reminder" stays as it is. It is now shown only when that is so: the setting is off, or the person was
  denied the maintenance on purpose.
- The three texts of the warning, the limit and its refusal were approved by the owner word by word on 2026-12-26. The words of the switch were approved by the coordinator.

## What the first use of the area left (SHIFT-FOLLOWUPS-SCREENS-2830)

| Where | Before | Now |
| --- | --- | --- |
| A link to the mark "ring everybody too" (`shift/ring-mark.ts`) | Every redraw of the page pulled it back to the mark | The page goes to the mark once for each opening |
| A rule that was written now (`screens/investigate-rules.ts`) | Its mark came only after the page was opened again | The marks are read again after the save |
| "Now on shift" on a tablet while a handover waits for its reader (`screens/shift-now.ts`, `shift/handover-view.ts`) | One worker or two to a page | Three. The key "I have read it" stands beside the title of the card, and the lines about closed events and about who has read come back once it was read |

Not done: a mark for the 37 alerts that are not critical. It needs a picture and the word of the owner first.

## Checks

2026-12-27. On the workstation with one worker, and on the test server at `9cbcb894c8` where it says so.

| Check | Result |
| --- | --- |
| `test_shift_followups_2830.py`, `test_shift_remind_worker_2830.py`, `test_shift_reminder_hour_2830.py`, `test_shift_maintenance_2820.py` | 8, 18, 14 and 40 passed |
| The other server tests of the shift and of the maintenance, on the workstation | `task_nobody` 29, `planned` 5, `roster` 66, `tasks` 27, `maintenance_215` 39, `maintenance_215b` 20 passed |
| `test_shift_alerts_2820.py`, `test_shift_review_2820.py`, `test_shift_steps_2820.py`, `test_shift_worker_2820.py`, on the server | 163, 45, 59 and 17 passed |
| `shift-followups-2850.spec.ts`, three sizes, before "Who can end a shift" moved | 30 passed, 3 failed: the settings of the teams scrolled on a phone |
| The same after it moved, on the server | 33 passed |
| "Now on shift" on a tablet while a handover waits, measured in Hebrew, in English and with an open alert | three whole workers, nothing scrolls |
| `evidence-shift-screens-2820.spec.ts`, on the server | 384 passed, 19 skipped, 2 failed: the scroll on a wide screen above. After its fix: NOT_RUN |
| `evidence-shift-maintenance-2820.spec.ts`, `-handover-2640`, `-auto-2670`, `-nav-2820` and the unit specs of the shift, on the server | 60, 52, 18, 21 and 56 passed |
| Build | exit 0 |
| Types, eslint, `pixel-shift-auto-2670.spec.ts`, on the server | clean, clean, 4 passed |

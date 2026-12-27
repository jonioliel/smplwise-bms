# SHIFT-FOLLOWUPS-2830 - what the shift area left for 2.83

Version 2.83. Server only; the texts of the screens belong to the screens of the shift. The coordinator asked for it on 2026-12-26. No migration.

## 1. A slot more than a year ahead

`GET` and `PUT /shift/teams/{id}/slots/{day}/{part}` accept any day up to 2100, and a wrong year in a date went unseen. For who can change the slot the answer now has
the warning `far_ahead` when the day is more than 366 days ahead: before saving and after it. Never a refusal. The same distance is the limit of a request to swap, where
it is a refusal since 2.82.

## 2. The number of open requests to swap

A worker could ask without an end, and each request is a message to a colleague. `POST /shift/swaps` is now 409 `shift_swap_limit` when the worker already has
`swaps.max_open` requests that wait (default 10, 1 to 100, in the settings of the shift area).

- Counted: requests of the own slots that the worker asked for, in all teams, that nobody answered and whose slot did not begin.
- Not counted and not limited: what a team manager asks for somebody in the team.
- A lower limit closes nothing; it only stops new requests.

## 3. Urgent requests

Service requests of residents, urgent ones too, are not alerts of a shift: no `ticket.` source is in `KIND_SOURCES` (`services/shifts/alerts.py`), so they reach whoever
they reached before and never call a backup.

Connecting them needs more than a new line there. Since 2.81.1 an urgent request rings while it waits for approval, and a phone that rang for it then does not ring again
when it is approved (`_rung_before` in `services/notify_channels.py`). The steps of the shift read "no ring went out" as "this person was not reached" and call the backup at
once. Whoever connects them has to count the earlier ring as a ring first. `test_a_service_request_is_no_alert_of_a_shift` fails until that is thought of.

## 4. A reminder to a worker without a right to the maintenance (SHIFT-REMIND-WORKER-2830)

Owner, 2026-12-25: yes, only for the tasks of the own team, and it can be changed in the settings. `services/shifts/reminded.py`, on top of SHIFT-REMINDER-HOUR-2830.

- Setting `tasks.remind_workers`, on by default. It works only while `maintenance.reminders_enabled` is on: that switch stays the one that starts reminders at all.
- Two sources, to that one person only: `shift.task_soon` (info), to the shift that will do the task, and `shift.task_late` (alert), to the shift that works now. They go out in the
  pass of the maintenance, at the same moment as its own reminders. In the app only by default, like those.
- Told: people of the shift who do not see the task in the maintenance only because nobody gave them the right. Whoever sees it hears the reminder of the maintenance, as before,
  and not both. Whoever was denied it on purpose hears nothing. The manager who stands in for an empty shift has a notice of their own (`shift.task_nobody`).
- What it says: the name of the task, the day and the hour, the team. It leads to the page of the shift and opens nothing in the maintenance.
- It ends when the task is done, moved, paused, deleted or given to another team or place; "late" ends "soon".
- `no_reminder` on the page of the shift is now true only when somebody of the team really hears nothing: denied on purpose, or the setting is off.
- One reminder for a due date, as in the maintenance: whoever joins the shift after it went out is not told again.

## 5. WhatsApp of a repeated ring (open, not written yet)

Found by reading `services/shifts/alerts.py` and `services/notify_whatsapp.py` at `3dfac44537`; neither case was reproduced yet. Both are older than SHIFT-RISE-2820. To be done
on the final tree of 2.82, with tests that fail first.

`_ring` numbers its dispatch with `sends`, the count of rings of the whole alert, and `_replayed` takes a person as already served when they have at least that many escalation
rows. The two numbers count different things.

1. **Twice.** The server stops between the planning of a ring and the removal of its outbox row. Whoever was rung for the first time by the second ring or a later one has one row and
   the step is 2 or more, so the same dispatch, run again, sends a second WhatsApp.
2. **Not at all.** The reminders of the ordinary escalation write escalation rows too, and do not raise `sends`. They run after the last step of the shift (`_repeat`), and also
   when a step fails again and again and the alert goes back to the ordinary pipeline (`_without_team`). When the shift then rings one of these people again, they can have as many
   rows as the step, and WhatsApp is skipped as `deduped`. Example with the default settings: nobody is on shift and there is no backup, the managers are rung (ring 1) and reminded
   once (two rows), one of them takes the alert and passes it to another manager (ring 2). Push is not affected; a person who has only WhatsApp is not woken.

Proposed: every ring carries as `after` the newest delivery row of the alert at that moment and counts as one step, as the ordinary escalation does since WA-RISE-2820.

## Rollback

Code only. 2.82 does not know `swaps` and `tasks.remind_workers` in the row `shift.settings` and ignores them; the first save there drops them, and 2.83 then starts again from the defaults. Open notices of the two new sources stay in the list
until the person closes them.

## Tests

`tests/test_shift_followups_2830.py`, `tests/test_shift_remind_worker_2830.py`.

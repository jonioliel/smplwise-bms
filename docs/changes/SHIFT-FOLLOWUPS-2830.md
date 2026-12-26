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

## Rollback

Code only. 2.82 does not know `swaps` in the row `shift.settings` and ignores it; the first save there drops it, and 2.83 then starts again from the default.

## Tests

`tests/test_shift_followups_2830.py`.

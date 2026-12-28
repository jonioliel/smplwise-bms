# CALENDAR-REST-2850 - what the calendar rooms work of 2.83 left for later

Target 2.85. No database change, no new text. Builds on CALENDAR-ROOM-MOVE-2830 (b8352561da).

- "This and following" keeps the dates that were taken out of the series out of the new series too, also when its hours change.
- "The whole series" from a date that was moved cancels the series. The screens now name it (`scope: "series"`); without a scope that date alone is
  cancelled, as before.
- Maintenance that expired and is opened again by one of its rooms compares the other rooms it had approved. One that was booked meanwhile waits.
- A series whose time zone changes, or that stops skipping holidays, is compared like a change of its hours. A series that starts to skip them only gives
  dates up and is not compared.

Tests, written before the change: `tests/test_calendar_rest_2850.py`, `frontend/tests/unit-calendar-rest-2850.spec.ts`, and the request bodies in
`unit-screens-fix-b-2520.spec.ts` and `home-v3-p2.spec.ts` (the whole series is named now).

The 2.83 train and CALENDAR-COUNT-SPLIT-2830 were merged in on 28.12. A series over the change of the clock, to summer time and back, was already right
and has tests now: its hours, a split after the change, a new end, a date that was taken out, and the comparison with other bookings.

Left for a row of its own: a change of the hours of a series is still compared on a date that was taken out or moved, and can be refused for it.

Status before that merge, run on the PC on 27-28.12: `test_calendar_rest_2850.py` 10 passed; before the change 6 failed for the reasons above. Nine other calendar files
(room_move, date_rooms, displace_guard, displace_scope, engine_2300, attendees_2343, grid_edit_2343, far_series_2540, sync_2300): 208 passed.
`home-v3-p2.spec.ts`, the cancel test only, desktop: passed. Unit specs: 69 passed, 1 failed (`unit-calendars-conflict-hint-2480`, stale on this base,
corrected in c8c3c779dc). Types: one error, an unused import in `view-calendar.ts` of this base, already gone in the 2.83 train. eslint: clean.
Status after it, on the PC: `test_calendar_rest_2850.py` 22 passed, count_split 25, room_move 20, date_rooms 35, engine_2300 45.
NOT_RUN after it: the other calendar tests, the unit and screen tests, types, eslint.

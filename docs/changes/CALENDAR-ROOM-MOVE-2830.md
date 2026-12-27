# CALENDAR-ROOM-MOVE-2830 - a booking that moves or comes back asks for its rooms by the rules of a new booking

Target 2.83. Server only, no database change, no new text. Builds on CALENDAR-DISPLACE-GUARD-2830.

- A change of time compares every room that the booking holds, as a new booking of that room at that time: hours, capacity, conflicts, approval.
- A room that is free moves along. An approved room that would have to wait refuses the change (409 `change_needs_new_request`, the answer that a booking
  with rooms already had for its own calendar). Nothing is written.
- A booking that keeps its start is not held to the lead time of its rooms, so a meeting that already runs can end earlier or later. A later end compares
  the rooms as above; a change that stays inside the time an approved room already gave asks that room for nothing.
  A series is inside that time only when it keeps its rule and local start and does not end later; "this and following" always compares its rooms.
- A room that still waits goes on waiting. A request that itself waits may move; its room waits too when it is taken.
- One date of a series cannot wait for a room by itself, so it is refused also while the series waits.
- The undo of a delete compares the rooms too: 409 `conflict` when an approved room was booked meanwhile. A room that was not approved yet comes back
  waiting; an approval that was given still stands.
- An edit that does not change the time asks for nothing.

Tests, written before the change: `tests/test_calendar_room_move_2830.py`.

Status: NOT_RUN.

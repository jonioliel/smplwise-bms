# CALENDAR-DISPLACE-GUARD-2830 - a booking is displaced only when the request names it

Target 2.83. Server and screens, no database change. Builds on CALENDAR-LOAD-FAILED-2830.

Before, `displace_existing: true` displaced whatever the server found: every date of a series, every booking of the window, and neighbours inside the
buffer. The approver saw one day at most, the answer did not say what was displaced, and maintenance that wins did the same.

## The contract

- `POST /calendar/requests/{id}/decide` and `POST /calendar/maintenance` take `displace: [{event_id, calendar_id, start}]`. The start is there because one
  date of a series is displaced, not the series.
- The list is compared in the same write with what stands there now. Any difference, also a booking that is gone, answers 409 `displace_changed`, changes
  nothing and returns the full list: `details.conflicts` (an approval) or `details.overlaps` (maintenance).
- No list: 409 `slot_held` with the full list, also when `displace_existing: true` is sent. A page that stayed open during the update is refused and
  displaces nothing; it has to be loaded again.
- A row of an approval says `buffer_only` when it stands only inside the buffer.
- The answer of an approval carries `displaced`, and the audit of both actions carries the ids. No titles.
- Who may displace, and the setting that turns displacing off, did not change.
- Also corrected: a date of an open series past the cache was displaced with an empty local start.

## What the refusal may tell

- An approval: the title is what the approver reads on the grid of that calendar (contract 6.3). Only somebody who manages the calendar may decide, so today
  he always may read it, also when the booking belongs to a team whose calendar is closed to him.
- Maintenance: title and organizer only when the planner may open the calendar that the booking belongs to; otherwise the time and the room.
- Whoever may not decide gets 403 without a list.

## Who sends it

The approvals, the card of a booking on the grid, and the maintenance drawer. No other sender was found in the web application, its kiosk, room and resident
pages, the Android application, the bundled integration, or the server itself.

## The screens

- One list (`calendars/displace-list.ts`) in all three: title or "another booking", room, date, time, and a mark for the buffer. Up to three rows; with more, the
  number and a list that opens in pages and does not scroll.
- A series: the first press on "approve" asks the server, which lists every date. A date can then be left out.
- The grid named only the first of the bookings that it displaced; now all of them.
- Maintenance: a refusal stays on the screen (the preview after it used to clear it), and nothing says any more that the organizers were told. They are not.

Tests, written before the code: `tests/test_calendar_displace_guard_2830.py` (server), `tests/calendar-displace-guard-2830.spec.ts` (screens).

## A date of a series, and a series past the cache

- A date that holds two rooms gives up the room that was named, as a single booking does; the other room stays held. A maintenance window over both
  rooms leaves one row for that date. No migration: the room of one date is a `cal_event_rooms` row of the override itself, which nothing wrote before.
  A date that was displaced before this row keeps its meaning (all of it). What the date did not give up follows the series, also a room that still
  waits for its approval.
- A date that is moved has the room again only when a new booking of it, at that time and by that person, would be confirmed at once. Otherwise it stays
  given up.
- A series that is rejected, withdrawn, expired or cancelled frees what its dates held. Reopening it brings them back; a room
  that was booked meanwhile, on any date, waits for a decision instead. When the hour of a date that was confirmed by itself was booked meanwhile, the
  reopening is refused (409 `conflict`).
- A waiting series that is edited is compared on the dates with a row of their own too, before it is confirmed.
- An approval compares such a date too: the expanded series does not show it. A date that is left out of the approval does not take that calendar.
- The request lists hold whole bookings, never a date.
- An approval of a series and repeating maintenance are also compared with the bookings past the cache window, as a new booking already was. A series that
  is too long to be checked is refused (`series_check_failed`, the text that exists).
- The maintenance drawer says how many bookings were sent, not how many the server had to touch.

Tests, written before the code: `tests/test_calendar_displace_scope_2830.py`. On the code before it 6 failed and 2 passed; with it 8 passed (27.12).

Status, run on the PC on 27.12:

- `tests/test_calendar_displace_guard_2830.py` at a3301759fa: all but one passed. The one, about a planner who may not read a booking, gave the planner a
  role that reads every calendar. The role in the test changed, what it expects did not. NOT_RUN after that and after the second part.
- Screens at a3301759fa, desktop and phone: 31 passed, 10 skipped, 9 FAILED. Three tests of a series (both sizes) asked for dates that the demo data does not
  have; one on the phone pressed a key before its list was open; two are of CALENDAR-LOAD-FAILED-2830. The tests changed and were NOT_RUN again.
- `tests/test_calendar_date_rooms_2830.py` (every other place that reads or writes the room rows, and the points above): NOT_RUN, neither on the code
  before the fix nor on it. The planner test also asks as a site manager now, who does read the title: NOT_RUN.
- NOT_RUN: the other calendar tests of the server, the screens at this head, types, eslint, the design ratchet after the px values of the list became
  tokens, the pixel comparison, a live server. A reviewer read the second part at 5cc44940d0 and found two defects
  (a room that stayed held after the series ended, and two approved bookings after a move); both were corrected. The next
  reading, at 73549d4337, found two more places without a comparison (a reopening, an edit of a waiting series); corrected and read at 8e4673aa5b. One more
  was left, a date that was confirmed by itself; corrected, not read yet.
- Separate rows, all in 2.82 too: "cancel the series" from a displaced date cancels that date only; archiving a room leaves its bookings in the other
  calendars; "this and following" drops the dates that were changed one by one. The rooms of a booking that moves: CALENDAR-ROOM-MOVE-2830.
  Also separate: "this and following" starts without the dates that were taken out; a change of the holiday rule or of the time zone is not compared;
  repeating maintenance that expired and is reopened by one room.
- Open from the review: the lanes show the bookings in the hours of the opened request, not of the picked one (the server refuses and lists them all, so
  nothing unseen is displaced).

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

Status: NOT_RUN.

Paused 2026-12-27, local branch, code at bb542bd1d4 (holds CALENDAR-LOAD-FAILED-2830 at b7761c4789):

- Open from the review: a test, also on the phone, that "approve and displace" after a refusal sends the dates that were left out; the lanes show the
  bookings in the hours of the opened request, not of the picked one (the server refuses and lists them all, so nothing unseen is displaced).
- NOT_RUN: everything, server and screens; only the syntax was checked. Not read by the reviewers yet.

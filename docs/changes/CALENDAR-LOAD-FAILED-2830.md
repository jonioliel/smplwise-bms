# CALENDAR-LOAD-FAILED-2830 - what the calendar did not read is not shown as free

Target 2.83. Screens only. Builds on LOAD-FAILED-REST-B-2830, which did the edit of a booking.

| Place | Before | Now |
|---|---|---|
| The grid (`calendars/view-calendar.ts`) | an empty grid and one line of error; the hints read "free" from the week before; the same range was never read again | "did not load, try again"; a selection, a drag and the quick create say "whether the time is free was not checked"; a refresh that failed keeps the bookings and says they may be old; a copy is not placed among entries that were not read |
| The approvals (`calendars/view-approvals.ts`) | the booking that holds the window was left out without a word, and "approve" still sent `displace_existing` when the server had counted a conflict | the failure is said, with "try again"; a booking is displaced only after the window was read; a late answer of another request is dropped |
| A new booking (`calendars/event-drawer.ts`) | "free" of the time before stayed until the next answer, and answers could land in the wrong order | it goes at once, only the last answer counts, and a check that failed is said |

Known and not changed: when the server counts a conflict that the window does not show (a buffer between bookings, another date of a series), the
approval still displaces it under the key "approve".

Tests, written before the code: `tests/calendar-load-failed-2830.spec.ts`.

Status: NOT_RUN.

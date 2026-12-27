# CALENDAR-LOAD-FAILED-2830 - what the calendar did not read is not shown as free

Target 2.83. Screens only. Builds on LOAD-FAILED-REST-B-2830, which did the edit of a booking.

| Place | Before | Now |
|---|---|---|
| The grid (`calendars/view-calendar.ts`) | an empty grid and one line of error; the hints read "free" from the week before; the same range was never read again | "did not load, try again"; a selection, a drag and the quick create say "whether the time is free was not checked"; a refresh that failed keeps the bookings and says they may be old; a copy is not placed among entries that were not read |
| The approvals (`calendars/view-approvals.ts`) | the booking that holds the window was left out without a word, and "approve" still sent `displace_existing` when the server had counted a conflict | the failure is said, with "try again"; a booking is displaced only after the window was read; a late answer of another request is dropped |
| A new booking (`calendars/event-drawer.ts`) | "free" of the time before stayed until the next answer, and answers could land in the wrong order | it goes at once, only the last answer counts, and a check that failed is said |

A booking is displaced only when it stands in the lanes on the screen. When the server refuses the approval (409 `slot_held`) the bookings it names are
added to the lanes, and "approve and displace" is then an own decision. This also covers a booking that holds only the window of another request in the
same queue (its count of conflicts displaced it before, without a word), and a neighbour inside the buffer (it was refused before too, but nothing said
how to go on).

Not covered by the screen: another date of a series, a second booking of the window, and a booking that was made meanwhile. The server displaces whatever
it finds once `displace_existing` is sent; its protection is a separate row.

Tests, written before the code: `tests/calendar-load-failed-2830.spec.ts`.

Found in the pictures: the approve key turned almost white under the mouse, with its white text (so also in 2.81.2). It now has the hover colour of the
other main keys (`calendars/styles.ts`).

Status, run on the PC at 07bc048f32:

- All 9 tests pass on desktop; 5 of them also run on the phone and on the tablet, and pass there. The first seven failed on the code before the row, the two
  tests of an approval over a booking that was not shown on 4388bacdc2.
- Neighbours, desktop: grid editing (2 skipped) and calendar management pass. Calendar views and the phone runs of grid editing passed at 4388bacdc2 and were
  not run again.
- Types of the changed files and what they import, eslint and 76 unit tests pass.
- Pictures were looked at in Hebrew, light, desktop and phone.
- NOT_RUN: the key under the mouse, which came after this run; the build, the types of the whole project, the pixel comparison, English and dark pictures,
  a live server.

# CALENDAR-TOLD-2830 - the calendar does not promise a message that is not sent

Target 2.83. Wording only, Hebrew and English. No change of behaviour, of the server or of the database.

A decision on a request sends nothing to the organizer of the request or of a booking that it displaces (`services/calendar/decisions.py`), and a new
request sends nothing to the manager of the calendar. Two screens said or implied otherwise. They now use the words of the maintenance screen.

| Place | Now |
|---|---|
| The window of a booking, before an approval that displaces (`calendars/grid-overlays.ts`) | the organizer gets no message and has to be told; for one booking and for several |
| The quick create, a request that needs approval (`calendars/grid-overlays.ts`) | the manager decides; no notification is promised |
| The message after a rejection and after an approval that displaced (`calendars/view-calendar.ts`) | the organizer has to be told |

Tests: `tests/calendar-displace-guard-2830.spec.ts`, two texts added to the case of the grid and one new case.

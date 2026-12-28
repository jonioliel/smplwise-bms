# CALENDAR-TOLD-2830 - the calendar does not promise a message that is not sent

Target 2.83. Wording only, Hebrew and English. No change of behaviour, of the server or of the database.

A decision on a request sends nothing to the organizer of the request or of a booking that it displaces (`services/calendar/decisions.py`), and a new
request sends nothing to the manager of the calendar. The calendar screens said or implied otherwise. They now use the words of the maintenance screen.
A request that was rejected or that expired is no longer in the list of the person who asked, so no screen says that the decision is shown there.

| Place | Now |
|---|---|
| The window of a booking, before an approval that displaces (`calendars/grid-overlays.ts`) | the organizer gets no message and has to be told; for one booking and for several |
| The quick create, a request that needs approval (`calendars/grid-overlays.ts`) | the manager decides; no notification is promised |
| The message after a rejection and after an approval that displaced (`calendars/view-calendar.ts`) | the organizer has to be told |
| The approvals (`calendars/view-approvals.ts`) | the empty list promises no notification; who has to be told, for an approval that displaces and for a rejection; no suggestions are promised |
| A new booking (`calendars/event-drawer.ts`) | the manager decides |
| The resident (`calendars/resident.ts`) and the home screen (`home/home-calendar.ts`) | where an approval is seen; that a rejected or expired request is not listed; whoever waits for a room that is freed gets no message |

Tests: `tests/calendar-displace-guard-2830.spec.ts`, two texts added to the case of the grid and one new case. The other texts have no case of their own.

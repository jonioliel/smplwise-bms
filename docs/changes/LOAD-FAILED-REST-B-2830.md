# LOAD-FAILED-REST-B-2830 - the reads that were left: a failure is said, not shown as "none"

Target 2.83. Builds on LOAD-FAILED-2820 (`components/load-state.ts`), which this branch does not change.

| Place | Before | Now |
|---|---|---|
| Edit of a booking (`calendars/event-drawer.ts`) | a day that was not read looked free, and a free time was suggested | no "free" and no suggestion; "did not load, try again", and the same day can be read again |
| Card of a boiler or a tap (`components/device-activity.ts`) | with unread schedules a second auto-off could be set; a refused cancel or switch was silent | no auto-off is offered when the schedules were not read, and its keys wait while they are on their way; the refusal is said |
| Deployment plans (`components/wk-schedule-library.ts`) | unread owners looked like "nobody owns it", with "take ownership" | neither action until the owners are read |
| Log of reminders (`maintenance/log-page.ts`) | a new filter over the list of the old one | the row, without the old list |
| My own numbers (`tickets/my-numbers.ts`) | nothing | the row |
| Next two weeks (`screens/tickets-overview.ts`) | dates of a quotation whose detail failed were left out | the existing "partial" line; a refusal (403/404) stays silent |
| Home diary tile (`home/home-diary.ts`) | "quiet today" | "not available", or no claim about the day when a part is missing |
| Events beside the large camera (`screens/live-wall.ts`) | "loading" for ever | the row |
| Partner delivery log (`components/sw-partner-api-card.ts`) | an unhandled rejection and "none" | the row |

Tests, written before the code: `tests/load-failed-rest-b-2830.spec.ts`, `tests/load-failed-rest-b2-2830.spec.ts`.

Status: NOT_RUN - neither the red run, the green run, types, eslint, build nor pictures. Only a syntax pass was done.

# SELECT-SELECTED-2850 - a list shows the value that is saved

Release 2.85. Screens only: no server change, no migration, no new text.

## What was seen
In the settings of the requests, a default department that the server refused stayed in the list as if it was chosen. Lists that are written the same way can stay
on a value that was cancelled or refused.

## The cause
The options marked the current value with the `selected` attribute. That is only the default of an option: once somebody picked an option by hand, the browser
no longer reads its attribute. The options now set the `selected` property, which always counts.

The default department also compares with what is in the list right now (`live`): a refused save changes nothing on the screen's side, so the plain comparison
would not write again.

## Where
Twenty files under `frontend/src`: `access-external/request-dialog`, `calendars/grid-overlays`, `calendars/view-approvals`, `components/sw-partner-api-card`,
`electricity/meter-readings`, `maintenance/tags-page`, `screens/investigate-playback`, `screens/investigate-rules`, `screens/kiosk-wall`, `screens/live-wall`,
`screens/system-diagnostics`, `screens/system-diagnostics-access-view`, `screens/system-diagnostics-backup-view`, `screens/water/page-accounts`,
`screens/water/page-settings`, `shift/slot-dialog`, `tickets/intake-queue`, `tickets/intake-settings`, `water/meter-card`, and `page-access/page-access-screen`,
which came first, in release 2.83 (PAGE-ACCESS-SELECT-2830).

`frontend/tests/unit-select-selected-2850.spec.ts` keeps the attribute out of these files.

## Release notes
- עברית: רשימות בחירה בהגדרות ובמסכים נוספים מציגות תמיד את הערך שנשמר, גם אחרי שמירה שנדחתה.
- English: Lists in the settings and on other screens always show the value that is saved, also after a save that was refused.

## Tests
A workstation, 2026-12-28, on 31eaa88525 with this change:

| What | Result |
|---|---|
| `select-shows-saved-2850.spec.ts` on the code before, phone | failed as expected: the refused department is shown as chosen |
| `select-shows-saved-2850.spec.ts` on the change, three sizes | 3 passed |
| `unit-select-selected-2850.spec.ts` | 20 passed |
| Types of the application and of the tests, lint of the files of the change | passed |

NOT_RUN: a screen spec for the other files, one by one, and the full gate. They have the same replacement and no case of their own.

## For the register
SELECT-SELECTED-2850, release 2.85. To REVIEW once merged.

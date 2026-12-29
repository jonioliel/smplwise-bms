# SELECT-REFUSED-2850 - a list that saves at once shows the value that is saved

Release 2.85. Screens only: no server change, no migration, no new text.

## What was seen
Some lists save the moment something is chosen. When the server refused, the message was shown, but the list stayed on what was chosen and not on the value that
is saved. Where the next person or device is drawn in the same place, the list stayed there too.

## The cause
The options marked the current value with the `selected` attribute, which is only the default of an option: once somebody picked an option by hand, the browser no
longer reads it. After a refusal the saved value is the same as before, so a plain property has nothing to write either. The options now compare with the page
itself: `.selected=${savedValue(...)}`, or `live(...)` in the list of the password reset.

While a save is on its way the list is disabled and keeps what was chosen; after the answer it shows the value that is saved. `components/saved-value` does this
for the lists that are disabled during a save. A list that is drawn for another row or another person meanwhile shows the value of that one at once. The list of
the password reset shows the saved value also during the save.

The lists of a device in the two screens of the multimedia were not disabled during a save. They are now, all of the same device together. The first of the two
screens (`system-multimedia`) also lost the message of a refusal, because the reading after it cleared it; the message now stays.

## Where
| File under `frontend/src` | Lists |
|---|---|
| `screens/system-alarm` | the four settings, the bypass switch and the panel of a sensor, the two policies of a user |
| `screens/system-local-users` | how a password is reset |
| `screens/system-doors` | the place of a station |
| `screens/devices-climate-kind-admin`, `screens/devices-type-admin` | the group of a climate device, the type of a device |
| `screens/plan-area-links-admin` | the area of a room |
| `screens/system-building-presence` | the room of a sensor, in the table and in its window |
| `screens/system-multimedia`, `screens/system-multimedia-players` | kind, profile, linked amplifier, room |
| `tickets/overview-settings`, `tickets/settings-locations`, `tickets/settings-dept` | the hour of the summary, the location of a department, the weight of a priority |

The alarm settings also keep what was just saved when the reading after the save fails; the list would otherwise go back to the older value.

Checked and left as it is: `screens/system-cast` draws the whole screen again after a refusal, so its lists are right.

## Release notes
- עברית: רשימות שנשמרות מיד עם הבחירה חוזרות לערך השמור כשהשמירה לא התקבלה.
- English: Lists that save as soon as you choose go back to the saved value when the save was not accepted.

## Tests
A workstation, 2026-12-28, on 57326557a6 with this change and ALARM-USER-CLEAN-2850. Every list of the table above has a case of its own.

| What | Result |
|---|---|
| `unit-select-refused-2850.spec.ts` on the code before (57326557a6) | 4 failed as expected, 1 passed (a setting that was saved) |
| `unit-select-refused-2850.spec.ts` on the change | 5 passed |
| `unit-select-refused-rest-2850.spec.ts` on the code before | 8 failed as expected, 1 passed (the casting) |
| `unit-select-refused-rest-2850.spec.ts` on the change | 9 passed, in two runs |

The runs above are on 61a7f25d55, where a list went back to the saved value already during the save. `components/saved-value` and the cases with a held answer
(what the list shows while it is saved, and a refusal that comes when another person or row is drawn) came after it. The two specs above and
`unit-alarm-user-clean-2850.spec.ts` on them: 17 passed, 1 failed on d58417fa83 (a player of the multimedia: with an older message on the screen the choice jumped back during the
save), and 18 passed with the change of the two multimedia screens.

NOT_RUN: types, lint, the screen specs of these screens, the whole unit suite and the full gate.

## For the register
SELECT-REFUSED-2850, release 2.85. To REVIEW once merged. Tests: the two specs above, with `npx playwright test -c playwright.unit.config.ts`.

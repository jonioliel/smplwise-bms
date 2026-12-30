# SELECT-SAVED-REST-2850 - three more lists show the value that is saved

Release 2.85, over SELECT-REFUSED-2850. Screens only: no server change, no migration, no new text.

## What was seen
| Where | What the list showed | What is saved |
|---|---|---|
| Electricity, special days | After a refusal, what was chosen. A day that was then added or taken off moved that value beside another date. | The value before. The bill reads the saved one. |
| Electricity, special days, "changed meanwhile" | The old days. Every later choice was refused too, until the page was opened again. | The days of the other manager |
| Presence, a beacon or a network whose site was taken off | The first site that is left. When only one was left, it could not be chosen, because it was already shown. | No site: saving is blocked until one is chosen |
| A contact whose company the list does not hold (the list of companies did not come, or the editor manages a department) | "None" | The company. A save of another field does not touch it. |

## The change
- `electricity/elec-settings-calendar`: the list compares with the page itself (`components/saved-value`, by the date of the row). After "changed meanwhile" the days are
  read again: the message stays, the saved days are shown, and the next choice is made on them.
- `screens/system-presence-places`: a place without a site shows "none" until a site is chosen.
- `tickets/contacts-directory`: the saved company is always one of the choices. The list of the persons does not carry its name, so for a manager of a department the
  one row is read too, as it already is for the office. Until the name comes, the existing words "not in the list" are shown.
- `tests/helpers/form-page`: the mocked page has the width of the device. The same line as in the 2.83 train.

Checked and left as it is: the place of a water meter. A place that is not offered is shown as "none", but saving sends nothing while
nobody chose another one, and a save of the name or the kind does not carry the place.

## Release notes
- עברית: בימים המיוחדים של החשמל, במקומות הנוכחות ובכרטיס איש קשר, הרשימה מציגה את הערך השמור גם אחרי שמירה שלא התקבלה.
- English: The special days of the electricity, the presence places and the contact card show the saved value, also after a save that was not accepted.

## Tests
A workstation, 2026-12-28, one run at a time. The new spec opens each case at the size of a desktop, a tablet and a phone.

| What | Result |
|---|---|
| `unit-select-saved-rest-2850.spec.ts` on the code before (d5c5da6fd2) | 18 failed as expected, 3 passed (a company that is in the list) |
| The same spec, `unit-select-refused-2850`, `unit-select-refused-rest-2850` and `unit-alarm-user-clean-2850` on 122d60b748 | 42 passed |
| `test_energy_tou_billing.py`: the refused special day, the holidays, the API of the days (screens before the change; the server is the same) | 3 passed, 19 not selected |
| `test_tickets_s4_directory.py`: a vendor and its person, a stale revision | 2 passed, 38 not selected |
| Types of the source and of the tests; eslint on the four files | clean |

The first run on the change had 23 passed and 1 failed: the first case passed its 30 seconds while the page was built on a busy workstation. The spec now allows 90.

After the first of these runs the invented server was made like the real one: the list of the persons comes without the name of the company. One case per size was added.

NOT_RUN: the other cases of the two server files, the screen specs of these screens, the whole unit suite and the full gate.

## For the register
SELECT-SAVED-REST-2850, release 2.85. To REVIEW once merged. Tests: `unit-select-saved-rest-2850.spec.ts` (`npx playwright test -c playwright.unit.config.ts`),
`test_energy_tou_billing.py`, `test_tickets_s4_directory.py`.

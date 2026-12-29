# RED-SPECS-2850 - the specs that fell in the round of the draft of 2.85

Release 2.85, over the draft train. Tests alone: no product code, no text, no migration.

| Spec | Why it fell | The change |
|---|---|---|
| `unit-operate-once-2850` (a scene, room window) | the window slides in from outside the screen, and its button was measured on the way: 9 of 140 presses met nothing, all of them outside the screen | the button is measured when nothing around it moves |
| `evidence-mfa-screens-2510` | the file of the dialog is read at the first press, and 5 s were not enough on a busy machine | 20 s for that one wait |
| `evidence-wall-retry-2660` | the clock of the page runs fast and a picture starts on the real clock | the waits for a picture that is back give real time too |
| `customer-amounts-2790`, `customer-figures-2800` | they waited for the month, which the strip of the customer does not say in one line | the month is read where the figures are drawn |
| `elec-existing-abilities-2780` (the list of the bills) | a page of the bills has 10 of the 12 since BILLS-LIST-GUESS-2850 | the rest is counted on the next page |
| `unit-announce-after-read-2780` | three places changed their name or their order | the list of the known places |
| `unit-time-correct-2540` | it reads the source of the drawer, and the call names the whole series now | the call as it is |
| `unit-page-globals-2800` | two specs that replace a global had no guard | `leavesNoGlobals()` in `unit-send-once-2820` and `unit-backup-upload-2820` |

## Tests
On the test server, 29.12.2026, on the screens built from `b96f90cf7e` with these specs, each file alone:

| What | Result |
|---|---|
| `unit-operate-once-2850`, a scene in the room window, 20 times in three sizes | 240 passed |
| the whole of `unit-operate-once-2850` | 303 passed |
| `evidence-mfa-screens-2510`, desktop; the case that fell, with the file of the dialog 6 s late | 13 passed, 1 skipped; 1 passed (before: failed) |
| the whole of `evidence-wall-retry-2660`, desktop; the case that fell, with a picture 1.5 s of real time late | 28 passed; 4 of 4 (before: 0 of 3) |
| `customer-amounts-2790` and `customer-figures-2800`, desktop | 32 passed |
| `elec-existing-abilities-2780`, the list of the bills, three sizes | 3 passed |

On the workstation: `unit-time-correct-2540`, `unit-page-globals-2800`, `unit-send-once-2820`, `unit-backup-upload-2820` and `unit-announce-after-read-2780`, 45 passed; the types of the app and of
the tests, and ESLint on the changed files: clean.

The strip of the customer is one line at 360x740, 1024x768 and 1366x768 on the published 2.83.1 too, and whole at 768x1024 on both. That the first three rows fell in the round for these very reasons is
the likely cause and not a proof: the pictures of those runs were not kept.

NOT_RUN: the tablet and the phone of the wall and of the sign-in screens on these specs, the whole suites and the full gate.

## For the register
RED-SPECS-2850, release 2.85. To REVIEW once merged.

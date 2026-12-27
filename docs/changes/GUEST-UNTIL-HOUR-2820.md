# GUEST-UNTIL-HOUR-2820 - in the invitation of a guest, each title stays beside its own hour

Branch `pilot/GUEST-UNTIL-HOUR-2820`, on the trial tree of 2.81 (52c6accc8d); target version 2.82. Screens only: no server change, no migration, no new text.

## What was wrong

In the phone's home interface, under the intercom, "invite a guest" holds a row with two hours. On a phone the four parts of that row wrapped one by one: the title "until" stayed on the line
of the start hour and its own hour went down to the next line. At 320 pixels the title "from" was also covered by its minus key.

## What changed

| Where | What |
|---|---|
| `frontend/src/home/home-intercom.ts` | a title and its hour are one pair (`.hpair`) |
| `frontend/src/home/home-styles-v3.ts` | a pair wraps as one. Where both pairs do not fit in one line, each has a line of its own: the title at its start, the hour at its end, like the other rows of the form. A computer and a tablet are meant to stay as they were, with both hours in one line |
| `frontend/tests/guest-until-hour-2820.spec.ts` | the new test: 320x640, 360x740 and 390x844 in four languages, the light and the dark look, the keys of an hour, and one line on a computer and a tablet |

## Languages

The home interface is offered in Hebrew and English. It has no Arabic or Russian words: in those languages its texts fall back to Hebrew. For them the test sets the language and the direction of
the page and writes the two titles into it, long ones on purpose. This proves the layout for them, not a translation.

## Tests

State of 26.12.2026. The code head is `fec5df0c63`; what ran on an earlier head is written so.

| What | On | Result |
|---|---|---|
| `guest-until-hour-2820.spec.ts`, over the screens before the change | test server, 25.12 | 15 failed, as they should (every width and language); 3 passed (the keys of an hour, a computer, a tablet), 33 skipped by the spec itself |
| the same spec over the change, three sizes | `1e340f0d6f`, test server | 16 passed, 33 skipped, **2 failed**: at 320 in English and in Russian the sheet scrolled. `fec5df0c63` fixes this |
| the same spec, the phone size | `fec5df0c63`, workstation | 16 passed, 1 skipped; the pictures were looked at |
| the same spec, a computer and a tablet | `fec5df0c63` | **NOT_RUN**; passed on `1e340f0d6f`, and the later rule holds only up to 340 pixels |
| unit specs of the home interface | `1e340f0d6f`, test server | 25 passed |
| pixel specs of the home interface | `1e340f0d6f`, test server | 42 passed, 27 skipped |
| neighbours, three sizes: `evidence-small-findings-2810`, `home-v3-p1`, `evidence-fix-mh4-2572`, `evidence-door-names-2800` | `56cd49d78b`, test server | 55 passed, 51 skipped, 2 failed, see below |
| the two neighbour files that failed, once more | `1e340f0d6f`, test server | 28 passed, 32 skipped |
| neighbours, unit and pixel specs | `fec5df0c63` | **NOT_RUN** |
| types of the app and of the tests, eslint of the three files | `56cd49d78b`, test server | passed; on the later heads **NOT_RUN** |
| `scripts/design_ratchet.py` | `56cd49d78b`, workstation | no count above the baseline |
| the full gate | - | **NOT_RUN** |

The two neighbour failures ran out of time while a page was opening, before the invitation was on the screen. Both passed when they ran once more, so they are read as load of the server; the cause
itself was not proven. What is NOT_RUN above is left to the trial round of 2.82.

## Seen beside it, not changed

`frontend/src/home/home-calendar.ts` builds the hours of a new event and of a room booking with the same four parts in one row, so the same wrap is expected there on a phone. It was read in the
code, not seen on a screen.

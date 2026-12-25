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

State of 25.12.2026, 02:30.

| What | On | Result |
|---|---|---|
| `guest-until-hour-2820.spec.ts`, over the screens before the change | tests of `56cd49d78b`, test server | 15 failed, as they should (every width and language); 3 passed (the keys of an hour, a computer, a tablet), 33 skipped by the spec itself |
| `guest-until-hour-2820.spec.ts`, over the change | - | **NOT_RUN**, in the queue of the test server |
| types of the app and of the tests, eslint of the three files | `56cd49d78b`, test server | passed. `1e340f0d6f` changed the test only; its types and eslint are NOT_RUN |
| `scripts/design_ratchet.py` | `56cd49d78b`, workstation | no count above the baseline |
| neighbours, three sizes: `evidence-small-findings-2810`, `home-v3-p1`, `evidence-fix-mh4-2572`, `evidence-door-names-2800` | `56cd49d78b`, test server | 55 passed, 51 skipped, **2 failed**, see below |
| unit specs of the home interface; the pixel specs of the home interface | - | **NOT_RUN**, in the queue |
| the full gate | - | **NOT_RUN** |

The two failures are **not sorted yet**. Both ran out of time while a page was opening, before the invitation was on the screen, on a loaded server. That points to the load but does not prove it;
both files are in the queue once more.

1. `home-v3-p1.spec.ts:98`, "phase-1 screens and sheets fit without scrolling ... tablet", in the desktop project: 10 minutes ran out in `open`, waiting for the page.
2. `evidence-small-findings-2810.spec.ts:126`, "three doors stay on the invitation; from four a list opens", in the tablet project: one minute ran out before the key "invite a guest" could be pressed.

Until these lines are filled in, the row is for a trial merge only.

## Seen beside it, not changed

`frontend/src/home/home-calendar.ts` builds the hours of a new event and of a room booking with the same four parts in one row, so the same wrap is expected there on a phone. It was read in the
code, not seen on a screen.

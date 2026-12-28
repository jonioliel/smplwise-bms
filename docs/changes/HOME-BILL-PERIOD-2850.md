# HOME-BILL-PERIOD-2850 - the electricity bill of the home app names a month only when the period is all of it

Stands on `2dd3e1d946`. No migration, no route, no text, no change on the server.

## Before

On the electricity bill of the home app, a period that begins on the 1st and is over before its month is was said by the name of the month: a bill of 1 to 15
October read "October 2026". So it was in the heading of the page (the open period), in the list of the previous bills, and in the name of the file where a bill
is saved rather than opened. The bill itself, and every sum on the page, were right.

## Now

A month is named only when the period is from its first day to its last. Any other days are said as this page already says them: `1.10 - 15.10`.

In the list of the previous bills such days now read in the direction of the page, as in its heading. In Hebrew they stood from left to right, at the far end of the
line, away from the names of the months. More bills are said by days now, so more people would have met it.

Whether these dates get a year is another row, which waits for an answer about its text.

## Where else a period is written

Read in the code. None of these uses `periodName`, and none has the fault: the bill file (always from day to day), the message to the managers about a draft that waits
(`energy_notify.period_label`), the bills of the residents app and their view on the customer card (both look at the last day of the month), the bills of electricity
and of water in the full interface (`wholeMonth`, or always the dates). The message to a resident about a bill carries its number and no period.

## Tests

`unit-home-bill-period-2850.spec.ts`: a part of a month from its 1st, the rest of a month, whole months, February of 28 and of 29 days, and periods over the end of a
month and of a year. `home-bill-period-2850.spec.ts`: the page, in Hebrew and in English, at every size.

## What ran

On a workstation, 2026-12-28, against the development server. On the code before (`17af5803d7`): 4 of the 14 unit cases failed, each a part of a month from its 1st, and
all 6 cases of the page, in both languages at the three sizes. On the change (`05987959ca`): all 14, all 6, and the unit files near it,
`unit-home-v3-p3-logic` and `unit-bill-paid-difference-2820`, 23 unit cases together.

The direction of the days: before (`cf91f62197`) the three cases in Hebrew failed and the three in English passed; on `544c5b6f70` all 6 passed, and the 23 unit cases again.

NOT_RUN: `home-v3-p3.spec.ts`, the types, ESLint, the unit set, the full gate. They are on the list for the test server.

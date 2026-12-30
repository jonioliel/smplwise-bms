# BILLS-LIST-GUESS-2850 - the first page of the electricity bills fits the window of a computer

Release 2.85, over the 2.83 train. One screen. No migration, no new permission, no new text.

## What was seen
The list of the electricity bills takes as many rows as the window has room for: the height of the window, less what stands around the rows, by the height of a row.
What stands around the rows was taken as 270 px and is 309 px, so at 1280x800, 1440x900 and 1920x1080 there was one row too many, and the page scrolled 22 to
36 px to show the end of its last row and the pager.

## The change
`electricity/bill-pages` and `elec-bills-list`: 310 px instead of 270 in a window of 1280 px and wider. At 1280x800 a page has 8 bills (9 before), at 1440x900
it has 10 (11 before) and at 1920x1080 it has 13 (14 before). At 1366x768 it stays 8. A tablet, a phone and the list of the water bills take their pages as
before.

## Release notes
- עברית: רשימת חשבונות החשמל נכנסת במלואה בחלון המחשב, בלי גלילה קטנה בסוף.
- English: The list of the electricity bills fits the window of a computer, without a short scroll at its end.

## Tests
A workstation, 2026-12-28, one run at a time.

| What | Result |
|---|---|
| Before: `bills-list-guess-2850.spec.ts`, a desktop, a tablet and a phone | 3 failed as expected (1280x800, 1440x900, 1920x1080), 4 passed |
| 3b957b5c3f: the same spec, with 1280x760 too | 8 passed (10 skipped: the sizes of a computer run once) |
| 3b957b5c3f: the whole of `bills-pages-2820.spec.ts`, over the dev server, the same three | 38 passed (22 skipped by the spec itself) |
| Types of the source and of the tests; eslint on the three files | clean |

NOT_RUN: the pixel specs, the whole suites and the full gate.

## For the register
BILLS-LIST-GUESS-2850, release 2.85. To REVIEW once merged. Test: `bills-list-guess-2850.spec.ts`.

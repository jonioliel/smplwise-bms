# RETRY-KEEPS-FOCUS-2820 - the keyboard stays on "try again" when a resident's card goes into pages for a moment

Row `RETRY-KEEPS-FOCUS-2820`, version 2.82. Branch `pilot/RETRY-KEEPS-FOCUS-2820`, on `f2a8a6a7ca` (the candidate of 2.81). Interface only: `frontend/src/tenants/residents-card.ts`. No migration, no new text.

The explanation of section 1 was read from the code first, and then proven: on the red commit `b75c1b0a06` the card went into pages on the way and the keyboard did not come back (section 4).

## 1. What was seen, and the explanation

In the full gate of 2.81 the test `rest: after a reading that failed, "try again" keeps the row and the place of the keyboard` (`bills-new-number-2800.spec.ts`) lost the keyboard once. From the code:

1. The row "The state was not loaded, try again" stands in the resident's card. The figures of the unit's customer are still being read, so his line over the card is one row.
2. The figures come. The line is drawn whole for one drawing, to know what it takes (`customer-card/unit-strip.ts`, `full`). The card under it is shorter for that drawing.
3. The card finds no density in which its lines fit, and shows them in pages (`split`). It opens the page that was open before, which is the first. The row of the button is on the second, so it is not drawn, and the
   browser takes the keyboard off a button that is not drawn.
4. In the next drawing the line is one row again and the card is whole. The button is back, and the keyboard is not on it.

Whoever works with the keyboard alone then starts again from the top of the page. With a mouse nothing is seen.

## 2. The change

- When the card goes from one page into pages, it opens the page of the line that has the keyboard. This is done before the drawing, while the button still has it.
- Only at that moment, and not at every measuring: whoever turns a page is not taken back to the line he left.
- When the card is whole again, the page that was opened for the keyboard alone is forgotten, and the page of before is the one that opens next time. A page that a person chose stays chosen.
- With the keyboard on the pager itself, or outside the card, all is as it was.

## 3. Tests

Both in `frontend/tests/bills-new-number-2800.spec.ts`, in the tablet size:

| Test | What |
| --- | --- |
| `"try again" keeps the keyboard when the card is in pages for a moment` | the figures of the customer are held until the button has the keyboard, and are then let go. Every drawing is looked at. The test also demands that the card was in pages on the way, so it cannot pass without the thing it is about |
| `a card that goes into pages opens the page of the keyboard, and the page of before when it is whole again` | the height is set by the test: whole, low with the keyboard on the row, whole, and low without it |

UNIT-STRIP-ONE-FRAME-2820 measures the line of the customer before it is painted, so the line itself no longer sends the card into pages. The first test now makes the panel low, and high again, while the
row reads. It still demands both: that the card was in pages, and that the keyboard was not lost in any drawing.

## 4. What ran

| Check | Result |
| --- | --- |
| esbuild on the two changed files (PC, 25.12) | the syntax is right |
| Both tests on the code of `b75c1b0a06`, tablet, twice (PC, dev server, 25.12 20:32) | failed 2 of 2 each. The first: the card was in pages, and the keyboard was off the button in 61 drawings, to the end. The second: the page of the keyboard was not open |
| The test of the gate, on the same code, twice | failed once, in the same way: the button had no keyboard while it read |
| The three tests with the fix, tablet, three times (PC, 25.12 21:10) | 9 passed |
| All of `bills-new-number-2800`, three sizes, over the built app (PC, 25.12 22:45) | 103 passed, 10 skipped, 1 failed: line 125 "no number was replaced", phone |
| Line 125, phone, in turns over the released 2.81.0 and over this branch, six times each (PC, 26.12 00:32) | failed 2 of 6 on each: an old weakness, not of this row |
| Line 125 with its fix (the test only, `42e3630df3`: it waits for the application and for the card of the address after a reload, as when it opens, and counts the reads of its own resident), the same build, the usual 5 seconds (PC, 26.12 02:46) | phone six times: 6 passed. Once in every size: 3 passed |
| The other tests of the card and of the customer's strip (`evidence-tenants-residents-2690`, `-pair-resume-2730`, `-multi-unit-2700`, `evidence-gate-join-code-edges`, `unit-strip-restless-2810`), three sizes, built app | 130 passed, 10 skipped, 13 failed, each on a first wait of 5 seconds on a PC short of memory |
| Those 13 again, the same build, 30 seconds for a wait (a scratch config; the tests as they are) (PC, 26.12 01:42) | 13 passed |
| Types of the app and of the tests, ESLint | no findings on `821387d5a4`, and none on 413961d9f0 |
| The first test in the round of the merged tree (7689dbf6c6), tablet | failed: the card was not in pages on the way; the keyboard was not lost |
| The eight tests "rest:" of the file with 9c087311fb, tablet, PC, built app | 8 passed |
| All of the file after the pager of the card is waited for (UNIT-STRIP-ONE-FRAME-2820, item 6; 413961d9f0, PC, built app, 27.12) | 104 passed, 10 skipped |
| The whole unit suite | NOT_RUN: stopped for the memory of the PC |

What is left: the screen still opens the first unit of the building before the one of the address, so on a very busy computer line 125 can wait more than its 20 seconds for the card (seen once in 12 runs, before the
fix of the test). The screen is changed in LINK-OPENS-ITS-UNIT-2820 (2.82).

## 5. Release notes

- **עברית:** בכרטיס דייר, הסימון של המקלדת נשאר על "לנסות שוב" גם כשנתוני הלקוח מגיעים באותו רגע והכרטיס עובר לדפים.
- **English:** On a resident's card the keyboard stays on "Try again" also when the figures of the customer come at that moment and the card goes into pages.

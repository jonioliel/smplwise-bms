# RETRY-KEEPS-FOCUS-2820 - the keyboard stays on "try again" when a resident's card goes into pages for a moment

Row `RETRY-KEEPS-FOCUS-2820`, version 2.82. Branch `pilot/RETRY-KEEPS-FOCUS-2820`, on `f2a8a6a7ca` (the candidate of 2.81). Interface only: `frontend/src/tenants/residents-card.ts`. No migration, no new text.

**Condition of the merge: the explanation of section 1 is read from the code and is not proven.** It stands only if the first test of section 3 fails on the red commit `b75c1b0a06`. If it passes there, this fix is
for a thing that does not happen, and it does not enter.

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

## 4. What ran

| Check | Result |
| --- | --- |
| esbuild on the two changed files (PC, 25.12) | the syntax is right |
| Both tests on the red commit `b75c1b0a06` | NOT_RUN: the test server is held by the gate of 2.81 |
| Both tests with the fix, the other tests of the card, types, ESLint | NOT_RUN |

## 5. Release notes

- **עברית:** בכרטיס דייר, הסימון של המקלדת נשאר על "לנסות שוב" גם כשנתוני הלקוח מגיעים באותו רגע והכרטיס עובר לדפים.
- **English:** On a resident's card the keyboard stays on "Try again" also when the figures of the customer come at that moment and the card goes into pages.

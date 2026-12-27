# METERS-WIDTH-2820 - large numbers and long names on the screens of the meters and the bills

Row `METERS-WIDTH-2820`, version 2.82. Branch `pilot/METERS-WIDTH-2820` on `pilot/TRIAL-2810` (`3eb50b4b86`, which holds `pilot/VIRTUAL-METER-UI-2810`). Screens only: no server code, no migration, no
change of design.

## 1. What was wrong

1. **The summary strip of meter control** on a tablet held upright (768 px): the cell "use today" was 8 px narrower than a number of six digits.
2. **The list of the energy** there, in English: 2 px too wide with numbers of six digits.
3. **An amount and its shekel sign** stood apart: the sign alone at the start of the next line, first seen in the messages of "jump around midnight" (`BILL-JUMP-MIDNIGHT-2810`).

## 2. What is done

- **The strip:** in the middle layout the cell of the use today is never narrower than its number; the others give way (`meter-control/overview.ts`).
- **The list:** when everything that gave way before is not enough, the column of the name gives up to 3 rem more, from 10 to 7. The name has its dots and its full text in the title, and a number is
  never cut.
- **An amount holds its sign** with a space that does not break, in every place that writes one: the electricity bills, accounts, wizard and prices, the water bills and accounts, the card of a customer
  and the turnover, and the bill cards of the home screen. The words did not change.
- **The tiles with an amount** in the accounts and the bills of the water and in an account of the electricity keep the number and its sign in elements of their own, so the space above does not reach
  them: from a million a number broke in the middle and its sign fell to a third line. Now a long number is written smaller, by the same mark as on the tiles of meter control (`data-long`,
  `electricity/tile-number.ts`), it is never broken, and the sign stays beside it. The hours of the night on the tile of the water alerts, 12 px too wide on a tablet, follow the same mark.

- **The water bill on a phone:** with amounts of six digits the table of the four columns stood 4 to 8 px over the edge of the paper in English. On a phone the margins of the paper and of its cells are
  narrower (`water/styles.ts`). The first walk had this in its list of what is allowed, under a wrong reason (a turned word across the page, which this paper does not have); the line is gone.

- **The hours of a time-of-use bill** stand in the narrow column beside the bill on a computer, and the table was wider than its card with ordinary numbers too: 6 px with the energy of 10,000 kWh, 14 px
  with a bill of 40,000 shekels, and in Hebrew the first digit of the amount was cut until one scrolled. It was so in 2.81.2. Beside the bill its cells are narrower and its letters one step smaller;
  where the column is as wide as the page (up to 1100 px) nothing changed (`electricity/styles.ts`). Bills of up to 900,000 shekels were measured, without a scroll.

Left as it is: the line of the bill tile on the home screen (`home/home-p3.ts`), which is one line with dots; the printed bill, which has no such break; "kWh" and "m3", which stand beside their number in
an element of their own.

## 3. The walk

`tests/unit-meters-width-pages-2820.spec.ts` opens every screen of the meters, meter control, the accounts and bills of electricity and water, the customers and the turnover, with names of a real length
that break a screen and with amounts a thousand times larger, at 1440x900, 1024x768, 768x1024 and 390x844, in Hebrew and in English. `tests/helpers/screen-fit-2820.ts` finds: a page or a box that is
wider than its place (the area that scrolls is measured by `tests/helpers/no-sideways-scroll-2820.ts`, the helper of 2.83 under a name of its own, because other tests did not run with it), a number that is cut, has dots or goes on in the next line, a list that scrolls sideways,
and a currency sign that stands alone on a line.

It ran on the old screens and on the new ones. Everything the row set out to mend was seen on the old ones and is gone on the new: the cell of the strip (8 px), the list of the energy and of the phases
in English (2 and 8 px), and fifteen amounts whose sign stood alone. It found two more in meter control:

- **The numbers on the tiles** lost their first digit. That is `METERS-TILE-CUT-2812`, a row of its own for 2.81.2, and its code is here as it is there.
- **The strip above the tiles**, on a tablet held upright in Hebrew: the same cell, 16 px. It is mended here in the same way.

The review found that this first walk was too narrow: the long names did not reach the water, the customers and the turnover (the client reads the text of an answer and not its JSON), a small sign under a
large number was not seen, a number broken in the middle was not measured, and a table that hides its last columns did not fail. All four are mended in the test. It now fails for everything that is wider
than its box, except what `KNOWN` in the test names with its size and why, and it asks that a long name is on the screen.

A tip that is not shown now (the values of the months on the invented customer card) is not measured as part of a box that neither scrolls nor cuts. A box that scrolls or cuts, and a page that such a tip makes wider, are still found.

Known, not solved here, and in that list by name:

- **`WATER-TABLES-FIT-2830`:** the tables of the water accounts, of one water account and of the electricity accounts hide their last columns on some tablets, mostly in English. It was so before.
- In English, the units `kvar` and `kVA` on the page of one meter are up to 16 px wider than their cell on a tablet held upright. Nothing is cut.
- With long names, the last bills on the card of a water customer lose up to 24 px of their last column on a tablet held upright. It is of `WATER-TABLES-FIT-2830` too.
- On the paper of an electricity bill, with very large numbers, the table of the months under the chart scrolls by itself. The PDF was not checked.

## 4. Tests

| File | What |
| --- | --- |
| `tests/unit-meters-width-pages-2820.spec.ts` | the walk, as a test (`SW_UNIT_PAGES=1`; `SW_SHOTS` keeps pictures and `walk.txt`) |
| `tests/unit-money-together-2820.spec.ts` | every function that writes an amount holds the sign, and no source line writes an ordinary space before it |
| `tests/unit-water-billing.spec.ts`, `tests/unit-response-models-followup-2450.spec.ts`, `tests/unit-home-v3-p3-logic.spec.ts` | the expected texts have the same space |

## 5. What ran

State of 2026-12-26.

| Check | At | Result |
| --- | --- | --- |
| Types of the product and of the tests, ESLint on the changed files (test server) | `21e77b292a` | clean |
| `unit-money-together-2820`, `unit-water-billing`, `unit-response-models-followup-2450`, `unit-home-v3-p3-logic` and the unit tests near them (test server) | `21e77b292a` | 152 passed |
| The same on the old screens | `21e77b292a` | 2 failed, as they should |
| The walk, writing down what it found: the new screens, then the old ones (test server) | `21e77b292a` | 36 passed, 4 failed: the water in English, a fault of the test, mended after it. 793 lines against 815; the 22 that are gone are the faults of the row |
| The walk as a test that fails (workstation): meter control in all four sizes and both languages, the water in English, and the accounts, the bills, the customers and the turnover on a phone and on a tablet held upright | `a933816fa7` | 24 passed of its 40 tests; the other 16 NOT_RUN on this head |
| The walk on the shared tree of 2.82 (test server) | `7689dbf6c6` | 13 failed. Mended in the product: the water bill on a phone. Mended in the test: the tips of the months, the words for a screen reader and the key of a board in the diagram of all the meters. Mended after a measure with ordinary numbers: the hours of a bill. Named as known: the two of a tablet held upright above, both as in 2.81.2 |
| The three that were left, measured on 2.81.2 (`7b1a60f4aa`), on the tree and with the mended hours, with ordinary and with large numbers (test server, 27.12) | `7689dbf6c6` | none of the three is new in 2.82. The hours: 0 to 41 px too wide before, 0 after |
| The walk after these | | NOT_RUN |
| The wider walk of section 3, on the new screens and on the old ones | | NOT_RUN |
| Types and ESLint after the tiles of the amounts | | NOT_RUN |
| The existing tests of the screens that were touched (bills, accounts, wizard, water, home) | | NOT_RUN |
| The baseline images | | NOT_RUN: with the train |

## 6. Release notes

- **עברית:** במסכי המונים והחשבונות מספרים גדולים ושמות ארוכים נכנסים במקומם גם בטאבלט זקוף, וסימן השקל נשאר ליד הסכום.
- **English:** On the screens of the meters and the bills, large numbers and long names fit on a tablet held upright too, and the shekel sign stays beside its amount.

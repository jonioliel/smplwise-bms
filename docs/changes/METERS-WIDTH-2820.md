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

Left as it is: the line of the bill tile on the home screen (`home/home-p3.ts`), which is one line with dots; the printed bill, which has no such break; "kWh" and "m3", which stand beside their number in
an element of their own.

## 3. The walk

`tests/unit-meters-width-pages-2820.spec.ts` opens every screen of the meters, meter control, the accounts and bills of electricity and water, the customers and the turnover, with names of a real length
that break a screen and with numbers a thousand times larger, at 1440x900, 1024x768, 768x1024 and 390x844, in Hebrew and in English. `tests/helpers/screen-fit-2820.ts` finds: a page or a box that is
wider than its place, a number that is cut or has dots, a list that scrolls sideways, and a currency sign that stands alone on a line.

It ran on the old screens and on the new ones. Everything the row set out to mend was seen on the old ones and is gone on the new: the cell of the strip (8 px), the list of the energy and of the phases
in English (2 and 8 px), and fifteen amounts whose sign stood alone. It found two more in meter control:

- **The numbers on the tiles** lost their first digit. That is `METERS-TILE-CUT-2812`, a row of its own for 2.81.2, and its code is here as it is there.
- **The strip above the tiles**, on a tablet held upright in Hebrew: the same cell, 16 px. It is mended here in the same way.

The rest of what is wider than its box is harmless (the chip of a menu, a chart that scrolls in its own frame, words for a screen reader), so the test fails for a page wider than the window, a number with
dots, a sign that stands alone, and whatever the strip and the list of meter control hide or push out. `walk.txt` beside the pictures has all of it.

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
| The same on the old screens, where it has to fail | | NOT_RUN |
| The existing tests of the screens that were touched (bills, accounts, wizard, water, home) | | NOT_RUN |
| The baseline images | | NOT_RUN: with the train |

## 6. Release notes

- **עברית:** במסכי המונים והחשבונות מספרים גדולים ושמות ארוכים נכנסים במקומם גם בטאבלט זקוף, וסימן השקל נשאר תמיד ליד הסכום.
- **English:** On the screens of the meters and the bills, large numbers and long names fit on a tablet held upright too, and the shekel sign always stays beside its amount.

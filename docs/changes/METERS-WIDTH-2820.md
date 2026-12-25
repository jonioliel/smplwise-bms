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

**The walk has not run yet** (part 5). Until it did, nobody can say that these screens have no other misfit, and that the two faults of the strip and the list are gone was not seen on a screen.

## 4. Tests

| File | What |
| --- | --- |
| `tests/unit-meters-width-pages-2820.spec.ts` | the walk, as a test (`SW_UNIT_PAGES=1`; `SW_SHOTS` keeps pictures) |
| `tests/unit-money-together-2820.spec.ts` | every function that writes an amount holds the sign, and no source line writes an ordinary space before it |
| `tests/unit-water-billing.spec.ts`, `tests/unit-response-models-followup-2450.spec.ts`, `tests/unit-home-v3-p3-logic.spec.ts` | the expected texts have the same space |

## 5. What ran

State of 2026-12-25, 02:30. The runs wait in the ordinary line of the test server, behind 2.81.

| Check | At | Result |
| --- | --- | --- |
| Types of the product, types of the tests, ESLint on the changed files (test server) | `21e77b292a` | clean |
| `unit-money-together-2820`, `unit-water-billing`, `unit-response-models-followup-2450`, `unit-home-v3-p3-logic` and the other unit tests near them | | NOT_RUN |
| The same on the old screens, to see them fail | | NOT_RUN |
| The walk on the old screens and on the new ones, with pictures before and after | | NOT_RUN |
| The existing tests of the screens that were touched (bills, accounts, wizard, water, home) | | NOT_RUN |
| The baseline images | | NOT_RUN: with the train |

## 6. Release notes

- **עברית:** במסכי המונים והחשבונות מספרים גדולים ושמות ארוכים נכנסים במקומם גם בטאבלט זקוף, וסימן השקל נשאר תמיד ליד הסכום.
- **English:** On the screens of the meters and the bills, large numbers and long names fit on a tablet held upright too, and the shekel sign always stays beside its amount.

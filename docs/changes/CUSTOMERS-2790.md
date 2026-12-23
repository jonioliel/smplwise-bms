# CUSTOMERS-2790 - the customers' rows of 2.79 on one branch

One branch for everything about a customer, so that 2.79 is built from one head: the customer card (`CUSTOMER-CARD-2780`), the two doors
(`CUSTOMER-TWO-DOORS-2780`), one customer leaving and the next one entering (`CUSTOMER-TURNOVER-2780`, `CUSTOMER-TURNOVER-UI-2780`) and the
unit types (`UNIT-TYPES-2780`), on the train of 2.78. Each row keeps its own change document; this one says what the parts needed from each
other. Everything about customers stays behind `customers.enabled` (off), except what section 4 names.

Migrations: 0263 (customers) and 0264 (unit types), after 0262 of 2.78, with no gap.

## 1. What was added between the parts

| What | How it works now |
|---|---|
| A turnover can be undone after its window was closed | The card has a row "Turnover of (date)" under the place, on the card of whoever left and on the card of whoever entered. On the card of whoever left it has "Undo the turnover" as long as the server allows it, and the reason when it does not. On the card of whoever entered it says that the undo is made from the card of whoever left, without a name: neither customer reads who the other one is |
| The next customer is entered later | The same row, on a place that was left empty: "Choose the next customer" opens the dialog at that step. The dialog says the same sentence: from the card of whoever left |
| A turnover told late | Days that belong to nobody's bill are in the row too, with the key that drafts them |
| A unit has one name | Every answer about a customer's place carries `unit_name`, as the residents' answers do (`wire/unit_name.py`), and the screens show it: "Room 5", or the site's own word such as "Studio 304". The fixed table of words in `customer-card/words.ts` is gone, and the guard of the unit types reads this folder too. The account of the next customer is named by the unit |
| The customers page opens to whoever may keep customers | With the card on, `energy.manage` / `water.manage` open the customers page in electricity and in water, as the server already allowed. No role got a permission it did not have |
| One word for one thing | "Customer turnover", "Open bill", "Customer type", "Company or VAT number", "Try again", "From" (the first day in a place), "Usage": the same in the card, the forms of both doors and the turnover, in Hebrew and in English |
| The turnover window keeps the reader's place | A refusal is focused and brought into view, a field to mend is focused and described by its message, and a key that its own press took away leaves the focus in the step |

Added to the turnover while it was joined (`CUSTOMER-TURNOVER-2780`, second review): when whoever enters already has an account on the same
meter, that account goes on and no second one is opened; a paused account of whoever leaves is closed without a bill; an earlier draft that
was not issued is named. The dialog shows each, with a link to the account or the draft and "Check again".

## 2. What the merge itself had to settle

- `shell/nav.ts`: the tab of the unit types stands before the rows of the customer screens.
- `services/backup` guards: the numbers of all three migrations.
- The list of units at the residents: the customer first and the unit's name under him; a unit without a customer shows its name and the
  number of its residents; in a mixed building the number of residents comes first.
- `i18n/lang/en.ts`: the packs of the customer card and of the meter control had one name after the merge, which left the whole customer card
  in Hebrew on the English screen. Found by the count of missing keys.
- `docs/i18n/EN_RATCHET.json`: 1000 texts are kept in Hebrew on purpose (977 before). The 23 are menu labels of the electricity, water and
  meter control rows in `i18n/nav-labels.ts`, each with its English beside it.
- Generated again, not merged by hand: the wire types, the API inventory, `GUIDE_ALL_HE.html`.

## 3. Defects of the parts that are closed here

| Defect | Where it was mended |
|---|---|
| The meter on the card of whoever left kept counting after his last day | `CUSTOMER-CARD-2780` 637b3ce5d and `CUSTOMER-TURNOVER-2780` b3ced543d: a meter counts for each customer only in his own days |
| A cancelled bill held the undo of a turnover | `CUSTOMER-TURNOVER-2780` b3ced543d |
| The hint about replacing a customer took the room of a unit on a wide screen | `CUSTOMER-CARD-2780` 8eac6fd2a. This was one of the three failures of `customer-card-on-2780`; the other two were steps of the test (four rows on a tablet, and the chart's tab was never opened), and not load |

## 4. What changes with the switch off

Two mended details of the residents' screens stay also when the customer card is off. They are named as fixes in the guide (chapter 54) and
belong in the release notes:

1. In a mixed building the list of units shows the number of residents of each unit first, so that it is not cut on a wide screen.
2. The resident's form has a title over the fields for the role, the language of the messages and the consent to WhatsApp.

## 5. Tests

See the table at the end of the run. The new ones of this branch:

- `smplwise_vms/backend/tests/test_customers_2790.py`: one name for a unit in every answer; one person from a new customer in the electricity,
  through the water, the residents, a unit of the site's own type, a turnover in the middle of a month, an empty place, the next customer and
  the final bill, to the card of whoever left; and the bills with the switch turned off again.
- `frontend/tests/customers-2790.spec.ts`, `frontend/tests/unit-customers-2790.spec.ts`: the row of a turnover on the card.
- `frontend/tests/customer-turnover-2780.spec.ts`, "where the reader is".
- `smplwise_vms/backend/tests/test_tickets_naming.py`: the customers group of texts is held to the naming rule.

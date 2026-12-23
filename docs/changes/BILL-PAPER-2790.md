# BILL-PAPER-2790: the paper of an electricity bill

Built on CUSTOMER-TURNOVER-2780. No migration, no new permission, no new route.

## 1. The printed page (`services/bill_pdf_html.py`)

- The heading of a column of numbers is on the side of the numbers, as on the bill on the screen.
- A quantity reads as in a Hebrew sentence: the number on the right and the unit after it.
- A name, an address, a tariff, a meter, the formula or the footer note with no Hebrew or Arabic letter is laid out from the left, so
  "12 Example Street" keeps its number in front and a full stop stays at the end. A text with a Hebrew letter is laid out as before.
- On a bill of two pages the past periods and the notes go to the second page together, and the mark of the bill ("מזהה חשבון") is at the foot of
  every page.
- In the table of past periods a thin line closes each pair of dates and quantity, so a quantity is not read with the dates beside it.

The bill on the screen (`frontend/src/electricity/elec-bill-paper.ts`) lays such a text out in the same way. The words of the page, its numbers
and its order did not change. The page is a Hebrew document, also for a reader of English: only what
people typed is in their own language.

## 2. Tests

`tests/test_bill_paper_2790.py`: 13 passed on a PC on 23 December 2026. The neighbouring files: not run yet on the test server.

Looked at, as a page in a browser: a regular bill, a final one, one of three days, a silent meter, a correction, a draft without an opening reading, long names,
seven meters, names in English, a price that changed inside the period. The PDF itself: not looked at yet.

## 3. The history of an account begins with the account (a commit of its own)

When a meter of an account was on an earlier account of another customer, the history of the account, the comparison and the chart on the
paper begin on the first day of the account, with the customers' module on or off. An earlier account of the same customer does not
shorten it. The first day of a stay in a unit is known only while the customers are on, as before.

An issued bill does not change: its data is sealed, and its file is the one that was stored. The rule is `account_span.own`; it writes
nothing, so the first day of an account can still be corrected.

This is one commit that can be reverted alone. Its tests are in `tests/test_bill_history_own_2790.py`.

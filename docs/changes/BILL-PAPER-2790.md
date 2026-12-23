# BILL-PAPER-2790: the paper of an electricity bill

Built on CUSTOMER-TURNOVER-2780. No migration, no new permission, no new route.

## 1. The printed page (`services/bill_pdf_html.py`)

- The heading of a column of numbers is on the side of the numbers, as on the bill on the screen.
- A quantity reads as in a Hebrew sentence: the number on the right and the unit after it.
- A name, an address, a tariff, a meter, the formula or the footer note with no Hebrew or Arabic letter is laid out from the left, so
  "12 Example Street" keeps its number in front and a full stop stays at the end. A text with a Hebrew letter is laid out as before.
- In the table of past periods a thin line closes each pair of dates and quantity, so a quantity is not read with the dates beside it.

The words of the page, its numbers and its order did not change. The page is a Hebrew document, also for a reader of English: only what
people typed is in their own language.

## 2. Tests

`tests/test_bill_paper_2790.py`: 13 passed on a PC on 23 December 2026. The neighbouring files: not run yet on the test server.

Looked at, as a page in a browser: a regular bill, a final one, one of three days, a silent meter, a correction, a draft without an opening reading, long names,
seven meters, names in English, a price that changed inside the period. The PDF itself: not looked at yet.

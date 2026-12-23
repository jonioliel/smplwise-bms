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
and its order did not change. The page is a Hebrew document, also for a reader of English: only what people typed is in their own language.

## 2. Tests

On the test server, 23 December 2026, on f349f540d: `test_bill_paper_2790.py`, `test_bill_history_own_2790.py`, `test_bill_pdf.py` and
`test_energy_bill_pdf_pipeline.py`, 116 passed, 1 skipped. The two tests of a bill of two pages were red on d50d6441b. Of the five
tests of the history two were red on b0ae8a36c, and three hold what does not change. The other direct neighbours are in `CUSTOMER-TURNOVER-2780.md`, section 5, with the 70 files that are NOT_RUN
and are covered by the full check of 2.79.

In the browser `electricity-bills.spec.ts` on the desktop size, on d50d6441b: 21 passed; the bill on the screen did not change after it. The
test of an address in Latin letters was red on the screen of 17ec90875. The tablet and the phone ran later, below. The type check of the product had no errors and the lint of the changed files was clean. The type check of the tests had one error, in
`frontend/tests/customer-card-wire.ts`; it was there before this row, and the line is replaced in 2.78.

Merged on trial with pilot/CUSTOMERS-2790 at c85f46dd0 and the record of statements of 8de12a9f7, on the test server on the same day:
`electricity-bills.spec.ts` 21 passed on each of the desktop, the tablet and the phone; the four browser files beside it 42; the paper, the
history, the PDF and the ledger 154 passed, 1 skipped; the turnover, the customer parts and the count forms 267; the bills of electricity
and water 140. Both type checks and the lint had no errors. The test of two pages failed once before that, when the busy server drew it with
the simple engine; it asks for the regular one now. The check that comes after that head (b6a633ba3) merges without a conflict: NOT_RUN together.

Looked at, as a PDF of the regular engine (WeasyPrint): a regular bill, a final one, one of three days, a silent meter, a correction, a draft
without an opening reading, long names, seven meters on two pages, names in English, a price that changed inside the period. Not looked at: a
meter with a transformer ratio, which comes with METERS-RATIO-2790. The simple engine (fpdf2) has a layout of its own, not changed here.

## 3. The history of an account begins with the account (a commit of its own)

When a meter of an account was on an earlier account of another customer, the history of the account, the comparison and the chart on the
paper begin on the first day of the account, with the customers' module on or off. An earlier account of the same customer does not
shorten it. The first day of a stay in a unit is known only while the customers are on, as before.

An issued bill does not change: its data is sealed, and its file is the one that was stored. The rule is `account_span.own`; it writes
nothing, so the first day of an account can still be corrected.

This is one commit that can be reverted alone. Its tests are in `tests/test_bill_history_own_2790.py`.

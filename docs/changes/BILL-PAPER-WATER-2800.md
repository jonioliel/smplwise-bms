# BILL-PAPER-WATER-2800: a water bill as a PDF, for the office

Row `BILL-PAPER-WATER-2800`, version 2.80. Branch `pilot/BILL-PAPER-WATER-2800-STAFF`, cut from `pilot/RESIDENT-BILLS-2790` (`2b77b91c8`), which prints a
water bill on the paper of the electricity bill for residents. Here the office gets the same page.

* `GET /infra/water/bills/{id}/pdf` (`water.bills`): drawn from the sealed snapshot at every request, with the logo of that bill. A draft and a cancelled
  bill say so across the page; `?copy=true` marks a copy. No file is kept, so there is nothing new to back up, to restore or to delete.
* The same refusals as in electricity, in the same words (`pdf_refusal`), and the same limit of files in a minute, which the two share. Every file that
  was opened is in the log (`water.bill.pdf`, ids only).
* `pdf` of a bill is `ready`, or `unavailable` with `pdf_unavailable` when the installation has no engine for it. `pdf_later` is gone.
* The page of a water bill: "הורדת PDF" for a bill that was issued, "תצוגת PDF" for a draft. When the file was not made one line says why, and "הפקת PDF מחדש" is
  there only when asking again may help.

Code: `routers/water_billing.py`, `routers/energy_billing.py` (`pdf_refusal`, `pdf_answer`, taken out of the electricity route as they were), `services/water_billing.py`,
`wire/water_billing.py`; `screens/water/page-bills.ts`, `api/water-billing.ts`, `water/i18n.ts`.

## Tests

`tests/test_water_bill_pdf_2800.py`, `frontend/tests/water-bill-pdf-2800.spec.ts`; the page itself: `tests/test_bill_pdf_water_2790.py`.

Results of 2026-12-23, on the test server:

| What | Result |
|---|---|
| The route, the refusals, the log, the page of the bill, the contract | 26 passed, 1 ran out of time while the server was busy (`test_the_file_of_a_water_bill`, `pdf_timeout`). The two files of tests of the PDF again: 14 passed; that test on its own, three runs: 1 passed each, about 2 seconds |
| Water bills and the electricity bills beside them | 43 passed |
| The page of a water bill on a desktop, a tablet and a phone; the water pages beside it | 12 passed; 18 passed, 2 skipped |
| Unit tests, type checks, lint | 34 passed; no type errors; lint clean |

The generated files (`API_INVENTORY.md`, `wire-consumption.ts`) were made again and did not change.

NOT_RUN: the full gate.

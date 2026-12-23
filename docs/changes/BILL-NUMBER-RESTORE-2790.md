# BILL-NUMBER-RESTORE-2790: a used bill number stays used after a restore to a new installation

Found by UPGRADE-PROOF-2790. It is in 2.78.0 too; the upgrade does not cause it.

## The problem

Electricity and water bills share one number space (`YYYY-MM-CCCC[/S][-R]`). The list of the numbers ever used (`energy_bill_numbers`) is never
part of a backup, so that a restore can never free a number. On a new installation it is therefore empty after a restore. What is left of the used
numbers is the restored bills.

Water looked at the list, at the electricity bills and at the water bills. Electricity looked at the list and at the electricity bills only. So
after a restore to a new installation, the first electricity bill of a customer and month could get the number of a water bill of the same customer
and month. CR-BILL-LEDGER-A-2436 recorded the difference as harmless, because every water number is in the list; that holds only where the list is.

## The rule

**Every kind of bill looks for a used number in the list and in the bills of every kind.** A kind that is added later joins `number_tables` of all
of them; `tests/test_bill_number_restore_2790.py::test_every_kind_looks_at_the_list_and_at_the_bills_of_every_kind` holds the two of today to it.

* The change is one name in `services/energy_billing.py` (`KIND.number_tables`). No migration, no new route, no text.
* A void bill keeps its number: the row is in the backup, whatever its state.
* A correction keeps the number of its own bill with the next `-R`, as before.
* The water module may be off. Its bills are still bills that carry a number.
* Without a restore nothing changes: every number is in the list, which is asked first.

## What a new installation still cannot know

The number of a bill that is not in the backup:

* one that was issued after the backup was made;
* one that was deleted at the end of the years bills are kept (`energy.bill_retention_years`).

Such a number can be given again on a new installation. The backup guide says so (`docs/user-guide/he/60-backup_HE.md`, 7ב) and says what to compare
before new bills are issued. A restore on the same installation keeps the list. A deleted draft never had a number.

`GUIDE_ALL_HE.html` is not built again here; it is built with the other guide pages of the version.

## Tests

`tests/test_bill_number_restore_2790.py`, 13 tests. The bills are made and issued through the routes, the archive is written and restored by the
product, and the new installation has its own data folder.

| Case | Before the change | After |
| --- | --- | --- |
| A water bill, restored (replace, merge), then an electricity bill of the same customer and month | the same number: FAILED (2) | `/2`: passed |
| The same with the kinds exchanged | passed | passed |
| A void water bill, restored, then an electricity bill | the same number: FAILED | `/2`: passed |
| A void electricity bill, restored, then a water bill | passed | passed |
| A correction before the restore, and corrections of both kinds after it | passed | passed |
| The water module off, with a water bill in the backup | the same number: FAILED | `/2`: passed |
| The water module off, without a water bill | the base number | the base number: passed |
| 120 random steps (issue, void, correct; both kinds, three months) without a restore, with the old lookup and with the new one | | the same numbers: passed |
| A deleted draft, and a bill past the kept years (the limit above) | | passed |

Run on the test server on this branch (`a5cd8a401` and the change), light lane: this file with the ledger, billing, water, homes and utility billing
files, 113 passed; eleven more billing, PDF, calendar and restore files, 211 passed. NOT_RUN: the full suite, the browser (no screen changed).

The two recorded statement traces of electricity (`tests/fixtures/bill_ledger_sql_golden.json`, `bill_ledger_b_sql_golden.json`) were written again:
the only difference is the two reads of `water_bills` when a number is chosen. The traces of water did not change.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `BILL-NUMBER-RESTORE-2790`:

* `title`: `A bill number that was used is not given again after a restore to a new installation, across electricity and water`
* `status`: `REVIEW`
* `branch`: `pilot/BILL-NUMBER-RESTORE-2790`
* `evidence`: `docs/changes/BILL-NUMBER-RESTORE-2790.md`

`management/test_catalog.json`, row `AT-BILL-NUMBER-RESTORE-2790-1`:

* title: `After a restore to a new installation an electricity bill and a water bill of one customer and month never carry the same number`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_bill_number_restore_2790.py`

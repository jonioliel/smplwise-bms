# BILL-FAIL-SHOWN-2820: an automatic bill that was not made is said

Base `925480bf55`. Found by reading the code (scan of the 2.82 findings), then reproduced by `tests/test_bill_fail_shown_2820.py`.

## What was wrong

1. An automatic bill that failed (no price on the date, a negative formula, a fault) was kept on its run row and counted in `GET /energy/bills/state`.
   No screen read that count and nobody was told, so a tenant could be without a bill for months. The same in water.
2. A group of meters whose status did not load was shown on the electricity list as "all well".
3. On the page of a water group, bills or a history that did not load were said to be "no bills" / "no history yet"; a status that did not load was
   shown as dashes without a word.
4. Above 500 bills the electricity list dropped the old ones: **not in this row**, it is `WATER-BILLS-200-2820`.

## What it does now

- `GET /energy/bills/not-made`, `GET /infra/water/bills/not-made` (`services/bills_not_made.py`): one item per group, described in
  `docs/architecture/ELECTRICITY_BILLING_API.md`, section 9.
- Over the list of the bills, and over an empty list (in the first month no bill at all may be made): one closed line, "ב־3 קבוצות מונים החשבון לא
  הופק". Open: the group, its customer, the days, the reason in words and the next try. Five groups, the rest with a press. An unknown code is said as
  a fault, never by its name.
- After the **second** failure of a group, one notification per pass (`energy.bill_failed`, `water.bill_failed`) to whoever is told of the drafts,
  with a count alone. The first failure is only shown: it often passes at the next try. Groups that were already failing when this version is installed
  are told once.
- Which bills were told is kept in the origin of the notification (ids, shown to nobody). So a pass that ends in the middle, a restart, or a database that was
  busy loses nothing: the next pass tells. Days that somebody gave up are not counted, as they are not on the screen.
- A draft that could not be stored for an unexpected reason is a failure like the others: it is in the list and is told. The next pass tries at once, as
  before; from the second failure on it waits as every failure does (6 hours, doubled, at most a day). An error of the database itself is not a failure of the bill.
- A failed read is shown as failed, with "try again" (`components/load-state.ts` of `LOAD-FAILED-2820`, taken as its first commit).

No sum and no bill changed. The wait between two tries changed only for a draft that could not be stored: until now every pass tried again. No migration.

## Expectations of earlier tests that changed

Both say what is left after `insert_draft` broke, and both still ask that no bill is left and that the next pass at the same minute makes it.
- `test_bill_ledger_lifecycle_b.py`: one account with three periods to bill, each one broke: 0 bills, and 3 kept failures where there were 0.
- `test_energy_billing_api.py`: one account, one period: 1 kept failure where there was none.

## Limits

- A notification that was deleted with age (the retention of the notifications) is forgotten: a bill that is still missing then is told once more.
- A failed period that is not a period of the group any more (its cycle was changed) is not tried again and stays in the list, with a next try that has passed,
  until a bill covers its days or somebody gives them up.
- A person who holds the bills of one building only gets no notification, as with the drafts; the line on the screen they do see.
- The water list reads the status of the first 60 groups (as before); past them there is a dash, and the tiles say "partial".
- An electricity group whose computation is refused right now (`error_code` of its status) still has a dash and the state of its meters; its bill is
  in the new line once it failed.

## Checks

Written first and committed red (`83d4ce436b`; the second review `184ef71110`). Results: NOT_RUN yet (queued on the runner): the backend files, ruff, types, eslint, units, screens in
three sizes, English and dark.

## Merge notes

`elec-bills-list.ts`, `water/page-bills.ts`, `api/electricity-billing.ts`, `api/water-billing.ts` are also changed by `WATER-BILLS-200-2820`: keep its
list and put `${notMade()}` first in the ready page and in the empty page. Regenerate the wire types and `contracts/API_INVENTORY.md` after the merge.

## On the assembled version of 2.82

- The full trial round of the assembled version (`7689dbf6c6`, 26.12) ran every backend file: no failure in `test_bill_fail_shown_2820.py` and `test_bill_fail_shown_building_2820.py`.
- `bill-fail-shown-2820.spec.ts` (`57f6a9dee`, dev server): 21 passed, in three sizes.
- ruff, eslint and the types of the tests on the assembled version (`57f6a9dee`): no finding.

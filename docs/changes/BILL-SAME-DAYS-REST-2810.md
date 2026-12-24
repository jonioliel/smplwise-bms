# BILL-SAME-DAYS-REST-2810 - what the review of BILL-SAME-DAYS-WARN-2800 left open

Electricity and water. Base: `pilot/BILL-JUMP-ALL-2800` at `d69befb3e9`, which has BILL-SAME-DAYS-WARN-2800 and BILL-JUMP-HOLD-2800. No migration.
Rules: `services/bill_same_days.py`, `services/before_issue.py`, `services/bill_ledger.py` (`auto_generate`). No amount of any bill changes.

| | Before | Now |
| --- | --- | --- |
| A ratio in the formulas, and a part that comes out as 1 or less (9.5 and 0.5) | asked every month, and the automatic bill always stays a draft | asked once, as with 20 and 20 |
| An approval on a bill that was cancelled | silences the next bill | ends with its bill |
| A held reading that the next reading settled | the draft goes on saying that it waits for a reading | it stops, at the next automatic pass (every 5 minutes) |
| Something unexpected in one automatic bill | the whole pass stops, and starts at the same bill the next time | that bill stays a draft with a reason, and the others go on |

## 1. A meter that is multiplied in the formulas

A share of a meter that a formula multiplies cannot be told from a whole, so it is asked once and the approval is remembered. Until now every
coefficient had to be above 1. A ratio of 10 that is divided 95 % and 5 % gives 9.5 and 0.5, so one coefficient above 1 is enough now.

- The approval names the accounts and their coefficients. Some of them alone are known from it too: after 9, 0.7 and 0.4 were approved, 0.7 with 0.4
  is not asked, although neither is above 1. It is looked for by the meter, so the order of the bills does not matter: the approval of all three can be on
  the bill of the 9.
- A changed coefficient and another account are asked, as before.
- Without any coefficient above 1 it is asked every month, as before: 60 % and 60 %, or a whole meter twice. A ratio so small that every part
  comes out as 1 or less looks the same, and is asked every month too. A ratio that is kept in the settings of the meter, where it belongs since 2.78, is never
  in a coefficient, and nothing here is about it.
- Approvals that were given in 2.80 count: they hold the same accounts and coefficients.

## 2. An approval ends with its bill

An approval counts while its bill is issued and was not cancelled, or while a correction that took its place is. The same holds for the approval of a
limit that is too low (BILL-JUMP-HOLD-2800), which is read from the same event.

## 3. A reading that was settled

A held reading is settled by the next reading of the meter, and a limit by a change in the settings of the meter. Nobody computes the draft again
for that, so its reason stayed. The automatic pass now reads the meters of the drafts that wait for a reading once more, as the computation of the draft does, and keeps
what it found in the history of the draft (`reading_waits`) when it is something else than before.

- Only the reason changes. The amount is computed when the bill is issued, as always, and a draft that is not up to date is said then (`draft_stale`).
- A person still issues an automatic bill that was held, also when it has no reason any more.
- A draft that cannot be read again goes on waiting, and stops no other. So does a draft with days whose readings were deleted since
  (`energy.raw_retention_days`, 90): a jump that is not there any more was not settled.

## 4. Something unexpected in one automatic bill

- In the check or in the issue itself: everything of the issue is taken back, the number too. The bill stays a draft and waits with a reason of its own, `auto_failed`,
  in the list, on its page and in the notice. An unusual reading is said first, because it has to be approved in any case. The log of the bill has `auto_held`, and the audit log has `energy.bill.auto_failed` /
  `infra.water.bill.auto_failed` with the bill. A person issues it.
- When even the draft could not be stored: nothing of it is left, the others go on, and the pass fails at its end. The next pass, five minutes later, tries
  that bill again. This is what a crash in the middle always left, and the tests of it are as they were.
- An error of the database itself (locked, a full disk) still ends the pass, also in the middle of an issue, and the next one goes on five minutes
  later. It says nothing about the bill, so it leaves no draft that a person has to issue.

`waits_for` of a bill has one more value, `auto_failed`.

Left as it was, on purpose:

- A held automatic bill whose reason is gone is not issued by the next pass (BILL-JUMP-HOLD-2800: a held bill is never issued later by itself).
- A draft that can never be stored is tried again every five minutes, with a line in the log of the add-on only: no audit row and no notice. A row for it
  needs a run row, and then a crash in the middle would no longer be made up by the next pass, which existing tests hold.

## 5. Tests

`tests/test_bill_same_days_rest_2810.py`, written first and red on the base. `tests/fixtures/bill_ledger_b_sql_golden.json` has one more read in every
automatic pass, and a savepoint around an automatic issue.

What ran, on the server, only the files this change can reach:

| What | On | Result |
|---|---|---|
| The new file, before the code | `1d8777919c` | FAIL as intended: 15 of 19 red, 4 guards green |
| 34 backend files (the new one, bills, automatic pass, notices, wire, texts, source scans) | `2fe666208d` | 3 red, 2 skipped, the rest green |
| The three tests that the review asked for, before their code | `02908d282d` | NOT_RUN: waits in the server queue behind the 2.80 rows |
| 17 backend files of the automatic pass, again | `eb4abebf86` | NOT_RUN, the same job |
| `gen_wire_types.py --check` and the two type checks | `eb4abebf86` (the frontend is as in `2fe666208d`) | NOT_RUN, same reason |
| `unit-bill-same-days-2800.spec.ts` and the `unit-i18n*` specs | `eb4abebf86` (the frontend is as in `2fe666208d`) | NOT_RUN, same reason |
| Browser tests, full gate | | NOT_RUN: they belong to the train |

- The 3 red tests are the crash tests that were there before (`test_a_crash_after_the_draft_write_leaves_nothing_and_concurrent_passes_make_one_draft`,
  energy and water, and `test_auto_restart_in_the_middle_leaves_nothing_and_concurrent_passes_make_one_draft`). They were right: the pass hid the crash.
  `95798cf7e0` changes the code and not those tests, and **no run has confirmed it yet**.
- `eb4abebf86` is findings 1 and 2 of the review (an approval is looked for by the meter; an error of the database in the middle of an issue ends the
  pass). **No run has confirmed it yet** either.
- `test_a_reading_that_was_deleted_with_the_old_ones_was_not_settled` and `test_an_unusual_reading_is_said_before_the_failure` were written together with
  their code, after the red run, so they were never seen red.

## 6. For the register

`management/tasks.json`:

```json
{"id": "BILL-SAME-DAYS-REST-2810", "title": "Before a bill is issued: an approval is remembered for every part of a multiplied meter and ends with its bill, a settled reading is no reason any more, one automatic bill never stops the others", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-SAME-DAYS-WARN-2800", "BILL-JUMP-HOLD-2800"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A multiplied meter with a part of 1 or less is asked about once, and its automatic bill is issued after one approval", "An approval on a cancelled bill does not silence the next bill; a correction in force keeps it", "A draft whose reading was settled is not shown as waiting", "Something unexpected in one automatic bill leaves only that bill a draft, with a reason and a line in the audit log"],
 "requirement_ids": ["R-BILL-SAME-DAYS-REST-2810-1"], "test_ids": ["AT-BILL-SAME-DAYS-REST-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/bill_same_days.py", "smplwise_vms/backend/smplwise/services/before_issue.py", "smplwise_vms/backend/smplwise/services/bill_ledger.py", "docs/changes/BILL-SAME-DAYS-REST-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-SAME-DAYS-REST-2810-1", "requirement_ids": ["R-BILL-SAME-DAYS-REST-2810-1"], "task_ids": ["BILL-SAME-DAYS-REST-2810"],
 "title": "Approvals of a multiplied meter, cancelled and corrected bills, a reading that was settled, and an unexpected failure in the automatic generation, electricity and water", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_same_days_rest_2810.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

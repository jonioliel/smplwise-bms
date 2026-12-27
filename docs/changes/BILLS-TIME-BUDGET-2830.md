# BILLS-TIME-BUDGET-2830: leak alerts do not wait for the bills

Target 2.83. Base `7689dbf6c6`. No migration, no setting, no new text.

## 1. What was wrong

The housekeeping is one thread that does its steps in order, every 30 seconds. Once in five minutes the automatic bills read again every draft that waits for a reading, and make the
bills that are due. All of it was one step. A draft over a meter that is read every minute is about a second of work.

Measured on 2.81.1, 26.12, on a busy PC, invented data (three meters of each kind, a reading a minute since 31.10, a counter that began again in the middle of November):

| Waiting drafts of each kind | A leak is told, after the pass began | The steps after the bills begin after |
|---|---|---|
| 0 | 0.6 to 2.0 s | 0.8 to 2.3 s |
| 20 | 25 to 31 s | 54 to 65 s |
| 50 | 77 s | 159 s |

In 2.82 a meter with old numbers and a jump costs five times that (`METER-REPLAY-2820.md`), when nothing lets its draft be skipped.

## 2. What changed

- **The order.** The leak alerts are looked for before the bills of the electricity. Nothing of the bills is read there.
- **A part at a time** (`services/bill_rounds.py`). A pass gives the bills of each kind 10 seconds, one bill at least, and goes on with the other steps. The next pass goes on from the
  bill it stopped at. A new round begins five minutes after the last one began, and not before that one ended.
- The pause is between two bills only, never inside the computation of one, a transaction or a connection.

## 3. What did not change

- The computation, the amounts, the numbers, who waits for a person and why, and the order of the bills: a round is the same code, with pauses. `auto_generate` and
  `before_issue.settle` do all of it at once, as before.
- What was found when the round began is checked again when each bill is made, as it was in a long pass: an account that changed is left for the next round, days that somebody billed
  meanwhile are skipped, and the run row is written with the bill.
- A failure of the round is raised when it ends, after the other bills, and the bills that failed are told then. Until it ends the step answers `None`: no success yet
  (`JOBS-FAIL-SILENT-2820.md`).
- A restart, or a pause of more than ten minutes (a demo), drops the round. The next one finds what is left.

## 4. Limits

- One bill is not divided. A bill over many meters that are read every minute can take longer than 10 seconds, and the pass waits for it.
- With many waiting drafts a round takes some minutes more than before, because of the 30 seconds between the passes. New automatic bills are made after the waiting drafts were read,
  so they wait for that too.
- The computation of one draft is not shorter.

## 5. What ran

| Check (workstation, 27.12) | Result |
| --- | --- |
| `test_bills_time_budget_2830.py`, `439dfffb4a` | 16 passed |
| `test_janitor.py`, `439dfffb4a` | 12 passed |
| `test_elec_climb_hold_2810.py`, `test_water_climb_hold_2810.py`, `439dfffb4a` | 19 and 8 passed |
| `test_data_rules_2_water_2550.py`, `test_data_rules_billing_2540.py`, `test_data_rules_water_2540.py`, `test_energy_elecbill77.py`, `test_meter_catch_up_setting_2820.py`, `test_silent_meter_quarter_2810.py`, `test_bill_draft_cleanup_2800.py`, `439dfffb4a` | 126 passed |
| `test_bill_fail_shown_2820.py`, `439dfffb4a` | all 30 passed; the process was cut at the end by the limit of ten minutes. The same file takes nine and a half without this row |
| `test_bill_ledger_lifecycle_b.py`, `439dfffb4a` | 23 passed, 2 failed: the recorded statements of an automatic run |
| The same file, this row over `f3f1d15f65` | 25 passed, with the record of 2.82 as it is |
| `test_jobs_fail_silent_2820.py`, `439dfffb4a` | 1 failed, corrected in 2.82 by `ae6ae55013` |
| The other files of the bills | NOT_RUN on this branch. They run on the assembled version |

The two failures of the record are not of this row. The branch stands over `7689dbf6c6`, whose record is older than the shift notices; 2.82 recorded it again in `bfb5023e5d`
(`SAVEPOINT shift_alert`, and the defaults of the new notices). Over the head of 2.82 this row adds no statement, takes none and changes no order.

With `DAYS-NOT-BILLED-ALERT-2830` one line is to be written by hand, though git sees no conflict: a round that was dropped in a pause does not look for the days either (`and not dropped` in `auto_round`).

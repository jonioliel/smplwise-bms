# BILL-SAME-DAYS-WARN-2800 - what is said before a bill is issued

Electricity and water. Base: TURNOVER-SEAL-2790 and METER-FALSE-READING-2790 on TRAIN-2790, merged with `pilot/TRAIN-2800` at `073f0764b`. No migration.
BILL-JUMP-HOLD-2800 changes which steps of a meter are asked about (1.2) and adds a reason; where the two differ, that document holds.
Rules: `services/before_issue.py`, `services/bill_same_days.py`, `services/bill_readings.py`. Screens: `frontend/src/electricity/before-issue*.ts`.

Two things are said before a draft is issued. Neither refuses for good: the person sees them once, in the issue dialog, and decides.

## 1. The rules

### 1.1 Days that another issued bill already charges on the same meter

A meter may be divided between accounts, and nothing marks it as divided but the formulas, so the shares are summed. For every meter the bill
adds, and for every day of its period: the coefficient of this bill, and the coefficients of the issued bills as each was sealed. Over one
whole meter, the other bills and those days are named.

| Case | Said |
|---|---|
| 30% and 70% of one meter; six shares of 17% (1.02, the rounding of whole percents) | no |
| A whole meter twice; 50% and 60%; an overlap of one day | yes, with exactly the days that are over |
| Periods that only touch | no |
| A day that a turnover split at an hour (`period.from_time`, `period.to_time` of the bill): each bill has its own hours of it | no; an hour that is on both, or the whole day beside a part of it: yes |
| A void bill, a draft, the bill that a correction replaces | not counted |
| A meter that a formula takes off (a main meter less a sub-meter) | not counted: it is not charged by that bill |
| Electricity against water | never compared |

**A meter that a formula multiplies** (a coefficient above 1, for example a transformer ratio written in the formula; one is enough since
BILL-SAME-DAYS-REST-2810): a share cannot be told from a whole, so it is said, with a sentence of its own. After one confirmation the same
accounts with the same coefficients are not asked again; a changed coefficient, or another account, is asked. The confirmation is read from
the history of the bills that are in force.

### 1.2 A step of a meter that was not an ordinary reading

For every meter of the formula, a meter that is taken off too, and for every step that touches the period of the bill (and the time it carries
over from the bill before it):

| `kind` | What happened | `amount` |
|---|---|---|
| `jump` | The counter rose by more than the meter can measure, the reading after it went on from there, and it was counted | the whole step |
| `uncounted` | The counter rose like that from an exact 0, and it was not counted | the whole step |
| `reset` | The counter started again, or fell to a lower level and stayed there | what was counted in that step (0 for a lower level) |
| `held` | A reading that is still held: it was not counted, and the next different reading decides | the step, or null when it is lower than the reading before it |

The day, in the time zone of the bill, is the one that the note on the bill says: for a jump, or a lower level that stayed, the day of the reading
that jumped, also when a later reading confirmed it after the bill ended; for a restart, the day of the reading that settled it; for a held reading,
the day it was first sent. A step belongs to a bill when some of the time it was counted over is in the bill.

What counts as such a step is decided once, where the readings are counted (`services/energy_counter.py`, METER-FALSE-READING-2790): the warning
reads the flags that are left on the readings and the reading that is held, and has no rule of its own. The note on the bill and the question
before it name the same moment and the same quantity. A restart that was counted at once, by an
earlier version, is told from its own reading. Ordinary, and therefore not said: a spike that was dropped, a restart that the source of the meter
announces (`last_reset`), a meter that was replaced (the bill shows it already).

**Days whose readings were deleted.** The steps are read from the raw readings, which are kept for a while (`energy.raw_retention_days`,
`water.raw_retention_days`). When the bill has days whose readings are gone although the meter was measured then, one sentence says until which
day nothing could be checked (`unchecked_until`), in the dialog and in the history of the bill (`readings_unchecked`). It asks for no
confirmation and does not hold the automatic generation. A meter that was added during the period lost nothing, and nothing is said.

### 1.3 The automatic generation

It never decides alone. A bill that has something to say stays a draft (event `auto_held`), and the notice that a draft is ready says why, on
the same channel and in the same words for electricity and water. The row of the draft and its page say it too (`waits_for`).

## 2. API

- `GET /energy/bills/{id}/before-issue`, `GET /infra/water/bills/{id}/before-issue` (whoever may issue the bill: `energy.bills` / `water.bills`, or
  `customers.bills`):
  `{billed: [...], readings: [...], unchecked_until, revision}`. `revision` names exactly what has to be confirmed, and is null when nothing has.
- `POST .../bills/{id}/issue` takes `seen`, the `revision` the person saw. With something else to say it answers 409
  `issue_needs_confirmation` with the list. It is checked inside the write, so of two people who issue together the second one is told.
- `waits_for` of a bill: `billed_days`, `meter_reading` or null. Only for who may see bills; it is not sent to anybody else.
- A draft that cannot be issued at all (its days are in another bill of the account, or the place passed on) is refused as before, and is not asked
  about.
- An issue that was confirmed is kept in the history of the bill (`issue_confirmed`, who and when) and in the audit log
  (`energy.bill.issue_confirmed`, `infra.water.bill.issue_confirmed`), with ids and numbers and without names.

## 3. The screen

The issue dialog that exists, one list in it. One bill is one sentence: the meter, the days, the customer and the number. Several bills are one
list of up to four lines and how many are left; when readings are said beside them, each of the two has up to two lines. So the dialog does not
scroll, on a phone too. The buttons are "Issue anyway" and "Back". The list is read before the dialog opens, so nothing moves under the pointer;
when something came up in between, the click shows it and issues nothing.
There is no issue of several bills at once in the product, so there is none here.

## 4. Tests

`tests/test_bill_same_days_2800.py`, `tests/test_bill_readings_2800.py`, `tests/test_bill_note_and_question_2800.py`, `frontend/tests/bill-same-days-2800.spec.ts` and
`frontend/tests/unit-bill-same-days-2800.spec.ts`. 23 and 24 December. "Train" is the commit of
`pilot/TRAIN-2800` that the branch was merged with when the check ran.

| What | Train | Result |
|---|---|---|
| The rule of the hours before the change | `073f0764b` | 3 failed |
| The three server files of the row, the ratio of a meter, the change of an account's customer, the speed of the customers' page, the customers role | `38fd56f7c` | 215 passed |
| The turnover, the seal, the corrections, the draft clean-up, both billing APIs, the data rules, the bills of the residents (16 files) | `38fd56f7c` | 827 passed, 2 skipped |
| Routes, wire types, texts of the server, notices (26 files) | `38fd56f7c` | 1,124 passed |
| The meters, their alerts, totals and settings, the history and the restore of bills (20 files) | `38fd56f7c` | 466 passed |
| The rest of the bills, customers and utilities (33 files) | `38fd56f7c` | 663 passed, 1 skipped |
| Whoever scans the code: gates, reports, the count forms | `38fd56f7c` | 1,976 passed, 10 skipped, 3 expected failures (xfail) |
| The ledger, its recorded statements | `38fd56f7c` | 75 passed, with the days that are said |
| The pages of this row on desktop, tablet and phone | `38fd56f7c` | 42 passed |
| The unit file of this row, the count forms | `38fd56f7c` | 17 passed |
| Days on no bill, the ratio, the bills of the residents, how to pay, the water paper, desktop and phone | `073f0764b` | 53 passed, 11 skipped |
| The electricity bills and accounts, desktop and phone, and the layout of every electricity page | `073f0764b` | 85 passed, 4 skipped, 1 failed: the formula step of the layout guard was not drawn within 5 seconds in one theme. Alone, on `38fd56f7c`: passed |
| The water pages, desktop | `073f0764b` | 107 passed, 32 skipped |
| The unit files of the interface | `073f0764b` | 7,569 passed, 42 skipped, 1 failed: the copy on the runner had no `www-resident` folder. With the folder, on `38fd56f7c`: 59 passed, with the count forms and the missing texts |
| Types of the application and of the tests, lint, missing texts, count forms, the design ratchet | `38fd56f7c` | no error |

Four tests of other rows bill one meter for the same days in two accounts. Each reads what is said before the issue and confirms it, and what it
compares did not change: `test_account_customer_change_2790`, `test_meters_ratio_2790` (the story of the ratio), `test_meter_control_upgrade_2780` and
`test_resident_bills_2790`.

The full gate did not run (NOT_RUN).

## 5. For the register

`management/tasks.json`:

```json
{"id": "BILL-SAME-DAYS-WARN-2800", "title": "Before a bill is issued: days that were billed already on the same meter, and readings that were not ordinary", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["TURNOVER-SEAL-2790", "METER-FALSE-READING-2790"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A meter that is divided between accounts up to a whole is not said; over a whole the other bills and the days are named", "A jump, counted or not, a restart and a reading that is still held are said with the day and the amount", "Days whose readings were deleted are said and stop nothing", "The automatic generation leaves such a bill as a draft, and the notice and the list say why", "Issuing anyway is kept with who and when", "Two people who issue together: the second one is told"],
 "requirement_ids": ["R-BILL-SAME-DAYS-WARN-2800-1"], "test_ids": ["AT-BILL-SAME-DAYS-WARN-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/before_issue.py", "smplwise_vms/backend/smplwise/services/bill_same_days.py", "smplwise_vms/backend/smplwise/services/bill_readings.py", "frontend/src/electricity/before-issue.ts", "docs/changes/BILL-SAME-DAYS-WARN-2800.md"],
 "evidence": ["docs/design/evidence/BILL-SAME-DAYS-WARN-2800"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-SAME-DAYS-WARN-2800-1", "requirement_ids": ["R-BILL-SAME-DAYS-WARN-2800-1"], "task_ids": ["BILL-SAME-DAYS-WARN-2800"],
 "title": "What is said before a bill is issued, electricity and water: the shares of a meter, one day of overlap, a void bill, two people together, unusual readings, deleted readings, the automatic generation", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_same_days_2800.py smplwise_vms/backend/tests/test_bill_readings_2800.py", "npx playwright test tests/bill-same-days-2800.spec.ts tests/unit-bill-same-days-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

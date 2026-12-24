# BILL-WHOLE-STORY-2800 - the bills of 2.80 as one story, from the meter on the wall to the resident's phone

| | |
|---|---|
| Branch | `pilot/BILL-WHOLE-STORY-2800` (tests and this document only; no product code) |
| Target version | 2.80 |
| Needs in the tree | every bill, meter and customer row of 2.80 |
| Data | every name, number and address is invented |

Every row of 2.80 that touches a bill was tested by itself. This one asks what none of them could: whether they are still right **together**, on one meter.

## The rule

> All the bills, and the days without a bill, are what was measured. After every step.
> No hour is billed twice, and no hour disappears. No resident sees what belongs to somebody else.

`Story.books(meter, until)` in `tests/bill_whole_story_world.py` is that rule as code. It reads only what the product answers to the office, puts every hour from 1 September in
a line - an issued bill, a draft, the hours between two customers, days that miss a bill, days that were given up, days that wait to be billed by hand, or not billed yet - and
fails when two lines are over one hour, when an hour has no line, when a line is not what was measured in its hours, or when the sum is not the sum. `Story.sees(card, ...)` asks
the residents' gate for every bill there is, cancelled ones and drafts too: his own are there with their totals, and every other one is the same answer as a bill that does not
exist.

## The world

There is nothing between the numbers on the meters and the bills but the product: every hour the mirror gets what each meter shows, and the samplers of the electricity and the
water read it into the real stores. One clock serves the server, the bills, the turnover and the residents' gate. The rates are round, so the bills are counted by hand from the
hours; 25 October 2026 has 25 of them.

## The stories

**By hand** (`test_three_months_of_bills_are_what_was_measured`), September to November: a false jump that is issued with a reason by the role "customer management" and taken off
in a correction; a transformer ratio that is corrected from October while September is billed; a meter that is replaced at 10:30 by one with another ratio; one customer who leaves on
the 15th at 14:00 and the next who enters on the 17th at 09:00, taken back once and done again; a bill that is cancelled, its days given up, taken back and billed again; a second
account over a meter of another home, whose bill is said to be of billed days, issued anyway and cancelled; a payment that is reported and confirmed, and a correction after it; a
change of the account customers pay to; the water beside all of it.

**By themselves** (`test_the_same_months_by_themselves_and_the_turnover_is_written_down_late`): the morning run issues every bill, and the turnover is written down only in November,
after the bill of all October was issued to who had left. That bill is cancelled, October is divided, the days before the new account began are billed by hand, and the last bill waits
five weeks as a draft, is cancelled, given up and made again.

**A jump that was taken off before the ratio was corrected**
(`test_a_jump_that_was_taken_off_before_the_ratio_was_corrected`, a ratio that goes up and one that goes down): a false jump is taken off the draft, and then the ratio of the meter is
corrected over the same days. What was taken off follows the ratio, so what is left on the bill is what the meter really showed.

## What it found

- `METERS-CONNECT-MIXED-2800`: a device with an electricity counter and a water counter. Found while the world of this story was built; it is a row of its own.
- A jump taken off a draft, and a ratio corrected after it: the two rows were right alone and not together. The author of `BILL-JUMP-ALL-2800` closed it (`e15275afe9`), so this row
  must board together with that head or after it. The third story holds it.

## Tests

`tests/test_bill_whole_story_2800.py`, four cases: **4 passed, none failed** on the workstation, one process, on `db74494e44` (the trial merge of every row of 2.80). On a busy workstation
the file takes six minutes; three quarters of it are the hours that pass, one by one.

- Both cases of the third story failed on the trial merge before `BILL-JUMP-ALL-2800` was at `e15275afe9`: 845 kWh and not 745, 98 kWh and not 298.
- `pilot/TRAIN-2800` did not hold all of these rows when this was written, so the file was **not run on this branch by itself** (NOT_RUN) and is expected to fail there until they board.
- The full gate and the browser tests did not run (NOT_RUN); no file of the product changed.

## For the register

`management/tasks.json`:

```json
{"id": "BILL-WHOLE-STORY-2800", "title": "The bills of 2.80 as one story: all the bills and the days without a bill are what was measured, after every step", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-JUMP-ALL-2800", "BILL-SAME-DAYS-WARN-2800", "TURNOVER-HOUR-AND-CARD-2800", "METERS-CONNECT-MIXED-2800"], "chapters": [], "screens": [],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["After every step the bills, the hours between two customers and the days without a bill are what the meters measured", "No hour is on two bills and none is on none", "A resident gets his own bills, and every other bill is the same answer as one that does not exist"],
 "requirement_ids": ["R-BILL-WHOLE-STORY-2800-1"], "test_ids": ["AT-BILL-WHOLE-STORY-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/tests/test_bill_whole_story_2800.py", "smplwise_vms/backend/tests/bill_whole_story_world.py", "docs/changes/BILL-WHOLE-STORY-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-WHOLE-STORY-2800-1", "requirement_ids": ["R-BILL-WHOLE-STORY-2800-1"], "task_ids": ["BILL-WHOLE-STORY-2800"],
 "title": "Three months of bills with every change of 2.80 on the same meters", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_whole_story_2800.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

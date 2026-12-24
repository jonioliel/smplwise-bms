# BILL-JUMP-HOLD-2800 - a bill with an unusual jump waits for an approval

Release 2.80. Electricity and water. Base: BILL-SAME-DAYS-WARN-2800 on TRAIN-2790. No migration, no setting.
Rules: `services/meter_pace.py`, `services/bill_readings.py`, `services/before_issue.py`. The check: `services/bill_ledger.seal`.

BILL-SAME-DAYS-WARN-2800 told every step of a meter that was not an ordinary reading, and asked about each. Most of them are real: on a meter whose
limit is too low nearly every reading is a jump. This row tells the two apart, so that a person is asked only about what may be false.

## 1. The rule

**The ordinary pace of a meter** is the third highest of the fastest rises of its days, over the period of the bill and the 60 days before it: a pace that
the meter reached on three different days. One wrong day, or two, cannot raise it. A rise is measured between every two readings, the ones that
waited included. A meter that was replaced starts afresh.

| A jump | The bill |
|---|---|
| Up to 3 times the ordinary pace | Told, stops nothing. The meter does this, whatever its limit says |
| Faster than that, and all of these together up to 1 % of the rest of the bill (each by the share of its meter) | Told, stops nothing |
| Faster than that, and together above 1 % | Waits for an approval |
| Fewer than three days to compare with | Counts as unusual |
| Ordinary for the meter, and more than 50 times its limit | Waits once: the limit is probably too low. Not asked again after it was approved, until the meter rises 3 times faster than what was approved |
| The meter was silent for a day or more | The step is compared with the third highest day of use |

A counter that began again and a held reading that is lower than the one before it have no pace to judge by, and always wait.

Beside METERS-RATIO-2790: after a correction of the transformer ratio the counter stays on the scale it began with. The jump, what may be taken off and the limit of the meter
are all compared and told as energy, on the scale of the bill (`test_bill_jump_ratio_2800.py`).

**An approval has a reason.** Whoever manages the bills writes it in the issue dialog (up to 300 characters). It is kept in the history of the bill with who and
when. The audit log says that a reason was written, not what it says. Days that were billed already in another bill are confirmed without a reason, as before.

**Every way of issuing.** The check is inside the issue itself, `bill_ledger.seal`, which cannot be called without what was found. So it holds for one bill, a
correction, the automatic generation and whatever is added later.

- The automatic generation issues the other bills and leaves this one a draft, and never issues it later by itself. The notice says why.
- A correction waits like every bill; the bill it corrects stands until then.
- A turnover does not wait. It says before it is saved that the final bill will stay a draft until it is approved, and the next customer has his account at once.

## 2. API

- `GET .../bills/{id}/before-issue`: `readings` are the lines that wait, `small` the ones that are only told, and `reason_required` says whether the issue needs a
  reason. A line has `kind` (`jump`, `uncounted`, `reset`, `held`, `low_limit`), `day`, `last_day`, `amount`, `count` and, for `low_limit`, `pace` in Wh or ml an hour.
- `POST .../bills/{id}/issue` takes `reason`. Without one it answers 422 `issue_reason_required` (`fields: ["reason"]`), after 409 `issue_needs_confirmation`.
- `waits_for` of a bill may also be `meter_limit`, and is now on every draft with an unusual reading, however it was made. It is read from the history of the bill
  (event `reading_waits`), so a list computes nothing. A new computation of the draft updates it.
- `missing` of a turnover may have `final_waits`, with the bill when it exists already.

## 3. Measured

Seven kinds of use (steady, a home, an office, a hall, a pump, and a load that runs on two days a month or on one), each healthy and with 13 false readings: 91 faults and 14 healthy
bills, on a meter whose limit is `x` times too low. The first month has nothing before it; later months have 60 days. Each cell: faults that wait / wrong bills that are issued /
faults that did not change the bill.

| Limit too low by | Electricity, first month | Electricity, later | Water, first month | Water, later | Healthy bills that wait, first month / later |
|---|---|---|---|---|---|
| 0.9 (the limit is right) | 53 / 8 / 30 | 53 / 8 / 30 | 55 / 8 / 28 | 55 / 8 / 28 | 0 / 0 |
| 3 | 71 / 3 / 17 | 61 / 6 / 24 | the same | the same | 4 / 0 |
| 12 | 77 / 3 / 11 | 67 / 6 / 18 | the same | the same | 4 / 0 |
| 20 | 78 / 3 / 10 | 70 / 6 / 15 | the same | the same | 4 / 0 |
| 50 | 83 / 1 / 7 | 74 / 3 / 14 | the same | the same | 4 / 0 |
| 80 | 91 / 0 / 0 | 91 / 0 / 0 | the same | the same | 14 / 14, once: the limit is too low |

- From 3 on, every wrong bill that is issued had its jumps told in the dialog. At 0.9 the 8 are rises that the limit of the meter allows in the time they
  took: 5 of them after hours or days of silence. They are not told, but for one.
- The 4 healthy bills that wait in the first month are the loads that run on one or two days.

What still passes: a false rise that is below the limit of the meter, or within three times what the meter does on ordinary days. On a meter that rests most of the month (a hall)
such a rise can be a large part of the bill. It is on the bill as a jump only when it is above the limit.

A load that runs on one or two days a month, above the limit of its meter, is asked about in the first month and not from the second on.

## Release notes

- **עברית:** חשבון חשמל או מים עם קפיצה חריגה של מונה מחכה לאישור, והסיבה נשמרת בהיסטוריה של החשבון. קפיצה שהמונה עושה גם בימים רגילים נאמרת ולא עוצרת.
- **English:** An electricity or water bill with an unusual jump of a meter waits for an approval, and the reason is kept in the history of the bill. A jump that the meter
  makes on ordinary days too is told and stops nothing.

## 4. Tests

On the test server, all pass: the rules and the hold 92, the days that were billed already 62, the ledger 159, energy 96 (1 skipped), water 39, customers and turnovers 166, meters 435
(2 skipped), wire and words 144; the types of the app and of the tests. On the workstation: 96 screen tests in three sizes, 40 unit tests, lint.

Changed with intent: the answer of `before-issue` and the 409 of an issue have `small`, `reason_required` and all their lists, so the exact expectations of
`test_bill_same_days_2800.py`, `test_bill_readings_2800.py`, `test_bill_ledger_cross_kind.py` and `test_bill_ledger_lifecycle_b.py` name them. The recorded statements of the ledger have one read of
the event `reading_waits` more for each draft.

## 5. For the register

`management/tasks.json`:

```json
{"id": "BILL-JUMP-HOLD-2800", "title": "A bill with an unusual jump of a meter waits for an approval with a reason", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-SAME-DAYS-WARN-2800"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A jump beyond the ordinary pace of its meter that changes the bill by more than 1 % leaves the bill a draft, and it is issued only by whoever manages the bills, with a reason that stays in its history", "A healthy meter whose limit is too low does not stop its bills; above 50 times the limit it is asked about once", "The automatic generation issues the other bills, and a turnover is saved and says that the final bill waits", "Electricity and water alike"],
 "requirement_ids": ["R-BILL-JUMP-HOLD-2800-1"], "test_ids": ["AT-BILL-JUMP-HOLD-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/meter_pace.py", "smplwise_vms/backend/smplwise/services/bill_readings.py", "smplwise_vms/backend/smplwise/services/before_issue.py", "frontend/src/electricity/before-issue.ts", "docs/changes/BILL-JUMP-HOLD-2800.md"],
 "evidence": ["docs/design/evidence/BILL-SAME-DAYS-WARN-2800"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-JUMP-HOLD-2800-1", "requirement_ids": ["R-BILL-JUMP-HOLD-2800-1"], "task_ids": ["BILL-JUMP-HOLD-2800"],
 "title": "Which jump of a meter stops a bill, and every way of issuing it: by hand, automatically, as a correction and in a turnover, electricity and water", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_meter_pace_2800.py smplwise_vms/backend/tests/test_bill_jump_hold_2800.py smplwise_vms/backend/tests/test_turnover_jump_hold_2800.py", "npx playwright test tests/bill-same-days-2800.spec.ts tests/unit-bill-same-days-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

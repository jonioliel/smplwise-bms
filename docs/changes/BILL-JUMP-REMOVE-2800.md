# BILL-JUMP-REMOVE-2800 - a false jump of a meter is taken off a bill

Release 2.80. Electricity and water. Base: BILL-JUMP-HOLD-2800. No migration, no setting.
Rules: `services/bill_removed.py`. Where it is computed: `services/energy_consumption.meter_window`. Screen: `frontend/src/electricity/bill-jump.ts`.

BILL-JUMP-HOLD-2800 keeps a bill with an unusual jump a draft. When the jump is real, the bill is approved with a reason. When it is false, the bill has to
change first: whoever issues bills takes the jump off it.

## 1. The rule

- **Only on a draft, only by whoever issues bills (`energy.bills`, `water.bills`; and `customers.bills` of CUSTOMER-ROLE-2800, on a draft that is not a correction), and only with a reason.** An issued bill is changed through its correction.
- **The amount** is proposed and may be changed. The proposal is the jump less what the meter used in the rest of the bill in the same time. When the same jump was
  already taken off another bill that stands, that amount is proposed. The server refuses more than the jump, less than the smallest digit of a bill, and an
  amount that would bring the bill below zero.
- **It leaves the time in which it was counted.** With a time-of-use tariff it leaves the hours that had it.
- **A jump over midnight between two periods** is in both bills, and each takes off its own part. The next bill does it by itself once the first is issued. Until then
  it stays a draft and says which bill it waits for.
- **A quarter of an hour that is cut** - by a turnover at an hour (TURNOVER-HOUR-AND-CARD-2800), or by a meter that stopped reporting - is split by time between the two bills,
  as its energy is. Both ask about a jump that was counted in it, and each takes off its own part. After a turnover the bills are of two accounts, so a person decides in each.
- **It can be put back** while the bill is a draft, also with a reason. What an earlier bill took off is put back only there.
- **A correction** begins with what was taken off the bill it corrects. A new computation keeps it too.
- **When the ratio or the calibration of the meter is corrected afterwards** (METERS-RATIO-2790) for the time of the jump, what was taken off follows it exactly as the energy does:
  in the draft, in a correction, and in the next bill, also after the readings were deleted. The false part is something that the counter showed, so nobody has to
  decide again. The log says how much it is now. A correction from a later day changes nothing in it, and an issued bill does not change. A jump over the instant from
  which the ratio is corrected is counted in two parts, each on its own scale.
- **What stays as it is:** the readings, the charts of the meter, and every other bill of the same meter.

**What is written.** The paper says how much was taken off, from which meter, how large the jump was and when. The log of the bill also has who and why. The audit log has
who, the meter, the amount and that a reason was written.

## 2. In numbers

Electricity: 0.60 a kWh before VAT of 18 %. Water: 8.00 a m3.

| | Counted | The jump | Proposed | The bill after it | Total before | Total after |
|---|---|---|---|---|---|---|
| Electricity | 1,050.00 kWh | 400.90 in an hour, usually 0.90 | 400.00 | 650.00 | 743.40 | 460.20 |
| Water | 17.880 m3 | 3.020 in an hour, usually 0.020 | 3.000 | 14.880 | 168.79 | 140.47 |
| Over midnight, one hour on each side | | 401.80 in two hours | 400.00 | 200.00 less in each of the two bills | | |
| The ratio corrected from 60 to 80 after 3,000.00 were taken off | 12,940.00 kWh | 4,012.00 in an hour, usually 12.00 | 4,000.00 by itself | 8,940.00 | | |
| A turnover at 14:06, the jump at 14:00 | 540.12 and 623.88 kWh | 300.02 in a minute, usually 0.02 | 300.00 | 420.12 and 443.88 | | |

**A meter that several accounts share.** The amount is of the meter, and a bill with 30 % of the meter goes down by 30 % of it. So all the bills together never go down by more
than the jump, as long as their shares are not above the whole meter. When two bills each charge the whole meter, the false jump is in both of them, and it can be taken off each.

## 3. API

- `POST .../bills/{id}/jumps`: `row_version`, `meter_id`, `at` (as `before-issue` names the line), `amount` as text (null: put back), `reason` (up to 300 characters). Answers the
  bill. 409 `bill_not_draft`, `revision_conflict`, `jump_gone`, `jump_not_removed`; 422 `jump_amount` (`most`), `reason_required`; 429 as a new computation.
- `POST .../bills/{id}/jumps/preview`: the same body without a reason; answers `amount` and `total`, and writes nothing.
- `GET .../bills/{id}/before-issue`: a line has `take_off` (the proposal, null when the line cannot be taken off) and `partly` (the bill beside it has the other part); `removed`
  lists what was taken off, with the number of the earlier bill when it was decided there.
- `waits_for` may be `previous_bill`, with the days of that bill in `waits_for_period`.
- A meter of the sealed document may have `removed`. Documents without it are as before.
- Events of a bill: `jump_removed`, `jump_restored`; `jump_removed` with `rescaled` is the amount after a correction of the meter, and nobody did it.

## 4. Limits

- Only a jump that was counted and that waits for an approval can be taken off. A counter that began again, a held reading and a limit that is too low cannot.
- A draft that was deleted and made again, also by undoing a turnover, begins without what was taken off, and waits again.
- A meter that the formula subtracts: when its jump is larger than everything else, the draft is refused (`formula_negative`) as it was before, so there is no bill to take it
  off. The formula or the reading is corrected first.
- A jump over the last midnight of a period, when both bills are issued: a correction of the first bill does not change the second. Whoever changes there what is taken off
  has to correct the second one too, and nothing says so yet: BILL-JUMP-MIDNIGHT-2810.
- The readings behind a jump are kept for a while. After they were deleted nothing new can be taken off; what was taken off stays, because the bill has it.

## Release notes

- **עברית:** אפשר להוריד קפיצה שגויה של מונה מטיוטת חשבון, בחשמל ובמים, עם כמות וסיבה. הנייר אומר כמה הורד ומתי הייתה הקפיצה. הקריאות של המונה נשארות כמו שהן.
- **English:** A false jump of a meter can be taken off a draft bill, electricity or water, with an amount and a reason. The paper says how much was taken off and when the
  jump was. The readings of the meter stay as they are.

## 5. Tests

On the test server, all pass: the removal, the pace, the hold and the days that were billed already 127, with the turnover and its neighbours 129, the ledger 159, energy 96 (1 skipped),
water 39, customers and turnovers 208, wire and words 123; the types of the app and of the tests. Screens: 262 tests of the bills, the customers
and the dialog in three sizes (138 skipped by their size); two found that the dialog scrolled with other bills and a jump together, and the two files of the dialog pass after the
change (72). 40 unit tests, lint.

**The four rows on one head** (`pilot/BILL-JUMP-ALL-2800` with the train at `d30c961aa`: this row, BILL-JUMP-HOLD-2800, MAIL-BY-PERSON-2800 and METER-REPLACE-START-2800), on the test server.
On `e15275afe` all pass: the removal, the hold and the note 69, the bills, the hour, the ratio and the days that were billed already 215, the mail and the payment details 209, the recorded statements
100 (8 skipped), the scans of the texts, the wire and the source, lint of 202 files, the types of the app and of the tests, 46 unit tests (4 skipped), 298 screen tests in three sizes (173 skipped by their
size), and the residents' page from its own build 52 (4 skipped). On `380d99553`, with the same server code of these rows before the last merge, all pass but the recorded statements, which were recorded again
after it: customers 280, residents 242, the correction of a ratio 204, energy 140, water 67, the mail 190, the accounts of people 238, texts 87, rights 65, routes 65, the rules of data 68, the measuring of
false readings 649, and the rest of the ledger. A quarter of the unit tests at a time: 1886, 1905, 1913 and 1894 pass, each on the head of its hour; the one that failed in the first quarter (`unit-arx-resilience-2540`, not of these
rows) passes alone. Six screen tests ran out of time beside a load of 44 on 16 processors, and pass on `e15275afe`.

**Neighbours.** This row boards after BILL-SAME-DAYS-WARN-2800 and BILL-JUMP-HOLD-2800, and changes their answers on purpose:

- `before-issue` and the 409 of an issue have `removed`, and a line has `take_off` and `partly`. The exact expectations of `test_bill_same_days_2800.py` (four tests),
  `test_bill_readings_2800.py` and `test_bill_jump_hold_2800.py` name the new fields; none of them was loosened.
- When other bills and a jump are in one dialog, one of the other bills is shown instead of two, because the key that takes the jump off needs the height
  (`bill-same-days-2800.spec.ts`).
- BILL-PAPER-WATER-2800: the page of a water bill draws the notes of the bill, so it says what was taken off, as the page of an electricity bill does.
- The recorded statements of the ledger (`bill_ledger_b_sql_golden.json`), recorded on the four rows together: 50 more than on the train before them. 48 are reads (what a draft waits for, the
  other bills of its meters, and what was taken off when a draft is computed); two write the default of the new notice of MAIL-BY-PERSON-2800 into its policy table. No statement went away or changed.

## 6. For the register

`management/tasks.json`:

```json
{"id": "BILL-JUMP-REMOVE-2800", "title": "A false jump of a meter is taken off a draft bill, with an amount and a reason", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-JUMP-HOLD-2800"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["Whoever issues bills takes a false jump off a draft or puts it back, with a reason, never more than the jump and never below zero", "The paper has the amount and the time, the log of the bill has the name and the reason too, and the readings stay", "A jump over the end of a period leaves both bills, each its own part, and the next bill says which bill it waits for", "Electricity and water alike"],
 "requirement_ids": ["R-BILL-JUMP-REMOVE-2800-1"], "test_ids": ["AT-BILL-JUMP-REMOVE-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/bill_removed.py", "smplwise_vms/backend/smplwise/services/energy_consumption.py", "frontend/src/electricity/bill-jump.ts", "docs/changes/BILL-JUMP-REMOVE-2800.md"],
 "evidence": ["docs/design/evidence/BILL-JUMP-REMOVE-2800"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-JUMP-REMOVE-2800-1", "requirement_ids": ["R-BILL-JUMP-REMOVE-2800-1"], "task_ids": ["BILL-JUMP-REMOVE-2800"],
 "title": "Taking a false jump off a draft and putting it back: the limits, the paper, the log, a shared meter, hours, two periods, a correction, electricity and water", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_jump_remove_2800.py smplwise_vms/backend/tests/test_meter_pace_2800.py smplwise_vms/backend/tests/test_bill_jump_hold_2800.py smplwise_vms/backend/tests/test_bill_same_days_2800.py smplwise_vms/backend/tests/test_bill_readings_2800.py", "npx playwright test tests/bill-jump-remove-2800.spec.ts tests/bill-same-days-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 7. The row that follows, for the register (2.81)

A jump over the midnight between two bills is in both of them, and each takes off its own part. When both are issued and the first is corrected, whoever corrects it is told that
the second needs a correction too. No bill changes by itself.

`management/tasks.json`:

```json
{"id": "BILL-JUMP-MIDNIGHT-2810", "title": "A correction of a bill says that the next bill has the other part of the same jump", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-JUMP-REMOVE-2800"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "fullstack", "requires_hardware": false,
 "acceptance": ["When a jump goes over the midnight between two issued bills, whoever corrects the first one and changes there what is taken off is told that the second one needs a correction too, with its number, in electricity and in water; No bill is changed by itself"],
 "requirement_ids": ["R-BILL-JUMP-MIDNIGHT-2810-1"], "test_ids": ["AT-BILL-JUMP-MIDNIGHT-2810-1"], "status": "BACKLOG", "blocker": null,
 "priority": "P2", "deliverables": ["docs/changes/BILL-JUMP-MIDNIGHT-2810.md"],
 "evidence": ["2026-12-24: Registered as BACKLOG for 2.81, by the release lead, from the review of BILL-JUMP-REMOVE-2800"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-JUMP-MIDNIGHT-2810-1", "requirement_ids": ["R-BILL-JUMP-MIDNIGHT-2810-1"], "task_ids": ["BILL-JUMP-MIDNIGHT-2810"],
 "title": "A jump over the midnight between two issued bills: a correction of the first one names the second, electricity and water", "kind": "unit/integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["The test files are named in docs/changes/BILL-JUMP-MIDNIGHT-2810.md when the row is built"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

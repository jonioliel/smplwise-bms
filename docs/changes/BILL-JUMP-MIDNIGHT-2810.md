# BILL-JUMP-MIDNIGHT-2810: a jump over the midnight between two issued bills

Follows `BILL-JUMP-REMOVE-2800.md` (sections 4 and 7). Electricity and water.

## 1. What a person sees

A jump of a meter that was counted over the last midnight of a period is on two bills, each with its own part. What is decided about it in one bill is true for the other
one too. A draft follows the issued bill before it by itself. An issued bill never changes by itself, so:

- **Before the issue.** Whoever corrects one of two issued bills, and decides otherwise there than in the other one, reads in the issue dialog what differs, the number of the other
  bill, how much will be added to it or taken off it, and its total after that. Nothing is asked and nothing is stopped: it is a line of the dialog.
- **After the issue** the window says what is left to do, with a key that opens the correction of the other bill: the draft of it that is there, or a new one.
- **On the pages of both bills** the same line stays until the two agree. The later decision is the one that counts, so the page of the bill that was issued first says that it is the
  one to correct.
- **From the second bill.** What the first bill took off is put back only in the first one. The line that says so has a key that opens the correction of the first bill.
- **Whoever may not correct bills** (they can be issued with less) reads that there is another bill and who can correct it: no number, no days, no amounts.

A name of a customer is not in the answer for anybody.

## 2. How it is decided (`services/bill_neighbours.py`)

- **The other bill:** an issued bill (issued, sent or paid) of the same account that touches the days of this one, from either side. After a turnover, also of the account that had the
  place just before or just after (`customer_turnover.beside`, from the record of the turnover). The bill that a correction replaces is not another one.
- **The same jump:** the same meter and at least one step in common, with a part inside both bills.
- **Another decision:** what this bill takes off, inside the days of the other one, is not what the other one took off there. A difference of less than a hundredth of that part is
  the same decision: the line of one bill may have more steps of the day than the line of the other. Both are compared on the scale that the meter has today, so a corrected ratio or
  calibration is not another decision.
- **The numbers** are those of the correction itself: the other bill is computed as its correction would be, with this decision, and nothing is written. So a share in the formula, hours
  of use and a new scale are in it. When it cannot be computed the line says that the correction will show it. When the formula has nothing of the jump nothing is said.
- **When:** only while two bills differ. Otherwise two or three rows are read and nothing is computed.

A correction of a bill that had taken over the decision of the bill before it takes over the new one, so it opens as it was told. A bill with a decision of its own opens with that, and a
person puts it back or takes it off there. When a jump that both bills took off is put back in the second one, the first one still takes it off, so it stays off, and the line names the
first bill (`bill_removed._put_back`).

## 3. The answer

`GET /energy/bills/{id}/before-issue` and `GET /infra/water/bills/{id}/before-issue` have two new fields; of an issued bill everything but `also` is empty, as before.

- `also`: for each other bill `bill` (id, number, days), `needs` (`other` or `this`), `correction_id` (the open draft that corrects the bill that needs it), `change`, `total`, `new_total`, and
  `jumps` (meter, day, `here`, `there`). For whoever may not correct bills all of them are null but `needs` and the jump of this bill itself.
- `decided` of a line in `removed`: the earlier bill that took the jump off, with its open correction.

`revision` does not count them: they are told, and not asked about. The 409 of an issue has an empty `also`, and the dialog keeps what it was told.

## 4. Limits

- One bill on each side is named. When a jump is as long as a whole bill, and three bills have it, the next one is named when the second is corrected.
- Two accounts that share a meter in the same days are not compared with each other: what was taken off in one is offered in the draft of the other, as before.
- Who may correct is asked of the permission of the bills for the whole installation, as the correction itself asks it (`customer_rights.itself`).

## Release notes

- **עברית:** קפיצה של מונה סביב חצות, בין שני חשבונות שכבר הופקו: מי שמתקן חשבון אחד רואה איזה חשבון נוסף צריך תיקון ובכמה הוא ישתנה, וכפתור פותח את התיקון שלו. שום חשבון לא משתנה לבד. בחשמל ובמים.
- **English:** A jump of a meter over the midnight between two issued bills: whoever corrects one of them sees which other bill needs a correction and by how much it will change, and a key
  opens that correction. No bill changes by itself. Electricity and water.

## 5. Where this meets TURNOVER-HOUR-REST-2810

The merge of the two is ready: `pilot/TURNOVER-HOUR-REST-2810-WITH-MIDNIGHT` at `3acbbf272e` (this row at `c31d7cc426`, and section 5 of `TURNOVER-HOUR-REST-2810.md` goes file by file). After
`c31d7cc426` this row only gave `bill_removed._sealed` its name back, and added a test and documents. Both rows add something to the same answer and the same window, and neither changes what the other one says. In a merge keep both:

| Place | This row | TURNOVER-HOUR-REST-2810 |
|---|---|---|
| `before_issue.Found` and its `api()` | `also` | `hours`, sent as `unbilled_hours` |
| The end of `before_issue.preview` | `bill_neighbours.decided(...)`, and `also` on what `look` returns | `bill_unbilled.read(...)` as the last argument of `look`: `return replace(look(kind, conn, bill, snapshot, readings, bill_unbilled.read(kind, conn, provider, bill, snapshot)), also=...)` |
| `before_issue.preview`, its arguments | `compute` and `corrects`, from both routers | none |
| `wire/energy_billing.py` | `EnergyJumpApart`, `EnergyAlsoCorrect`, `EnergyBeforeIssue.also` | `EnergyBillRef`, `EnergyUnbilledHours`, `EnergyBeforeIssue.unbilled_hours`. Then `scripts/gen_wire_types.py` again |
| `before-issue-text.ts`, `before-issue.ts` | `alsoText`, `alsoKey`, `alsoNotice`, `removedKey` | `unbilledText`. In the window: what was taken off, the other bill, the hours, the small steps |
| `NOTHING_TOLD`, `sameDays` of the demo, `wkwater-mocks.ts` and the two specs of 2.80 | `also: []`, `midnight*` | `unbilled_hours: []`, `quiet` |

Three files meet for another reason, with the train of 2.80 and not with that row: `services/bill_removed.py` (`_put_back` here, `of_issued`, `standing` and `without` there, side by side: keep all) and
`screens/water/page-bills.ts` (the period of the issue window is `billed(b)` there; the end of the line and the key are of this row), and in `services/customer_turnover.py` `beside` of this row stands
beside what `CUSTOMER-ROLE-BUILDING-2810` changes.

What one row does for the other, once both are in:

- The numbers of `also` are of the whole correction. When the bill to be corrected is the last one of whoever left, and the meter was quiet at its end, its correction also adds the hours that
  `unbilled_hours` tells of, and `change` has them. Both lines then name the same bill, and one correction does both.
- The price of a correction is the one of `bill_ledger.prices_kept` there, because `also` computes with the same `compute`, so the total it says stays the total of the correction.
- An issued bill answers only `also`. `unbilled_hours` is told before an issue.
- To test in the merged tree: a quiet meter at a turnover inside a day, and a jump over the hour of the turnover, in one bill.

## 6. Tests

| What | Where, and on which code | Result |
|---|---|---|
| `test_bill_jump_midnight_2810.py`, stopped by a time limit after 12 of its 16 cases | a workstation, `eb9b1cc41f` | 9 passed, 3 failed for one cause, two bills that were issued in the same second; corrected in `0192b4b332` |
| The same file, all of it | the test server, the merge with TURNOVER-HOUR-REST-2810 (`3acbbf272e`, the code of `c31d7cc426`) | 13 passed, 3 failed, each because of the case itself (a wrong import, a calibration of days that were billed, a time zone as text). The three cases were corrected in `8073af8cd0` |
| The same file, six cases: these three, the two that failed first and the turnover | a workstation, this branch at `8073af8cd0` | 6 passed |
| `test_bill_jump_hour_turnover_2810.py`, a turnover inside a day | the same | 1 passed |
| `test_bill_jump_remove_2800.py`, `test_wire_consumption_2450.py`, `test_bill_hours_2800.py` | the same | passed |

NOT_RUN: the new files on the code before this row, the other ten cases on this branch by itself, the other tests of bills with the recorded statements of the ledger, the types, the unit and the screen tests in three
sizes, the full gate and a real installation. All but the last two wait in a queue.

## 7. For the register

The two entries are in section 7 of `BILL-JUMP-REMOVE-2800.md`. What changes in them:

- `management/tasks.json`: `status` REVIEW; `acceptance`: "Whoever corrects one of two issued bills that share a jump over midnight is told, before the issue and after it, which other bill needs a
  correction and by how much it will change, in both directions, with a key that opens it; electricity and water", "No issued bill changes by itself", "Whoever may not correct bills is told that
  there is another one and who can, and nothing of it", "After a turnover the bill of the customer before or after is named the same way"; `deliverables`:
  `smplwise_vms/backend/smplwise/services/bill_neighbours.py`, `frontend/src/electricity/before-issue.ts`, `docs/changes/BILL-JUMP-MIDNIGHT-2810.md`; `evidence`: `docs/design/evidence/BILL-JUMP-MIDNIGHT-2810`.
- `management/test_catalog.json`: `procedure`: "python -m pytest smplwise_vms/backend/tests/test_bill_jump_midnight_2810.py", "npx playwright test tests/bill-jump-midnight-2810.spec.ts",
  "npx playwright test -c playwright.unit.config.ts tests/unit-bill-same-days-2800.spec.ts".

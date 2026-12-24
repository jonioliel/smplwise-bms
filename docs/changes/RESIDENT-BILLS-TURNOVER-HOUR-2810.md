# RESIDENT-BILLS-TURNOVER-HOUR-2810: the hour of a turnover in the residents' app

Status: built. Server and the residents' page. No migration, no new setting, no new text.

Since TURNOVER-HOUR-AND-CARD-2800 a home may pass from one customer to the next at an hour of a day. The bills divide that day; the residents' app
still knew whole days. Now it goes by the same hours: whoever lived in a home until 14:00, or from 14:00, sees in their bills and in their consumption
exactly their own hours of that day. Nothing of who was there before or after is counted, and nothing of their own is missing.

## The rule

A stay in the app (`services/resident_bills.Stay`) is made of the customer's days in a place. Its first day may now begin, and its last one may end, at
an instant inside the day: the hours kept with the stay (`customer_holdings.starts_at` / `ends_at`), and nothing else. Everything the app decides
is decided on these: which bills are seen, which days are counted, which places a bill is of, which first days wait for a bill.

* **A bill** has the hours it was sealed with (`period.start_utc` / `end_utc` of the sealed bill, when it says an hour). It is seen only when all of it is inside
  the stay. It is read as it was issued: no issued bill changes, and one of whole days has the same answer, letter by letter.
* **Consumption** is read between the instants of the stay, also when the account itself knows no hour. A bill that was sealed for exactly these days and
  hours counts in place of the readings.
* **An account that a turnover closed** counts until its last hour. After it the same meter counts for whoever came next, and for this
  customer only on another account. So somebody who comes back is counted once. (Until now the closed account went on counting on the days of the second
  stay, beside the new one, also without an hour.)
* **A month with two stays in it** is not a whole month, so it is not compared with the month before (`complete` is false).
* **Hours in which a home was empty** are nobody's.
* **A stay that ended at an hour of today** is over (`until`). The page stays open until the end of that day, as it does without an hour.

The days on a person's own card, the last day of the mark and the day of a new number are days, as they were.

## What is sent

`period` of a bill, of its lines, of a month of consumption and of the first days that wait for a bill has two more keys, `start_time` and `end_time`
(HH:MM of the installation's clock), and only when that day is split. Without an hour neither key is there. The night the clock is moved back has the same hour
twice; the bill says it as the paper bill does, and the sums are of the right one.

On the page the hour stands beside its own day: "5 Dec, 14:00 - 31 Dec 2026"; inside one day "5 Dec 2026, 10:00 - 16:00".

## Somebody who comes back on the same day

The turnover refused it: the account of the first stay has a bill of that day, and it was taken for one that stands in the way. When that account
ended at an hour of the day and they come back at that hour or later, it is not (`customer_turnover._left_earlier`). An account that was billed for the whole day still is.

## Not changed, and worth knowing

* **An account that the turnover did not divide.** The office may keep an account out of the turnover, or open one by hand that begins on the day of
  a turnover. Such an account has no hour, so its bill is of the whole day, with hours of the other customer in it. The resident is not shown that bill (it is not only
  theirs), the consumption is right, and the list of bills that nobody is shown does not name it. The office sees it as before.
* **The mark "receives bills" ends with the stay.** Whoever comes back is marked again by the office, and then sees both stays.

## Tests

`smplwise_vms/backend/tests/test_resident_bills_turnover_hour_2810.py` (every number is worked out by hand beside it: two turnovers on one day, an empty home, the same resident
again, both nights of the clock, a turnover that was taken back, a resident who was removed, issued bills, two homes, water), `frontend/tests/unit-resident-bills-hour-2810.spec.ts`, and
the pictures "the hour of a turnover" in `frontend/tests/evidence-resident-bills-2800.spec.ts`.

| What | Where | Result |
|---|---|---|
| the new server tests, 21 cases | PC | 21 passed, in two runs of 17 and 4 (one run is cut after ten minutes) |
| the same tests on the base, before the code | server | 16 of 20 failed (the other four are what has to stay: bills of whole days, a turnover by whole days, issued bills, the chart): the hour is not shown, 210.00 in place of 110.00, the last bill of the first resident is missing, `until` is empty, the hour of the water is not shown |
| unit tests of the page, with those of RESIDENT-BILLS-2800 | PC | 46 passed |
| build of the residents' page | PC | passed |
| the page with an hour, he / en / ar / ru, three phone and tablet sizes and a wide screen, text of 200% | PC | 10 passed, 6 skipped (Arabic and Russian are drawn on the smallest size only) |
| the generated wire types against the server | PC | passed |
| types of the app and of the tests | PC | passed |
| lint | PC | passed |
| `test_resident_bills_hour_2800.py`, a neighbour | PC | 3 of 4 passed; the fourth compared the days of a split month without the hour, and now asks for the hour too. The corrected one: NOT_RUN yet, in the queue |
| the other neighbours: bills, office, new number, turnover, gate, wire | server | NOT_RUN: the queue of the server did not reach them behind the work of 2.80 |

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`, the row that is there: `status` REVIEW, `deliverables`
`["smplwise_vms/backend/smplwise/services/resident_bills.py", "frontend/src/resident/bills-logic.ts", "docs/changes/RESIDENT-BILLS-TURNOVER-HOUR-2810.md"]`.

`management/test_catalog.json`, `AT-RESIDENT-BILLS-TURNOVER-HOUR-2810-1`: `procedure`

```json
["python -m pytest smplwise_vms/backend/tests/test_resident_bills_turnover_hour_2810.py",
 "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-resident-bills-hour-2810.spec.ts",
 "cd frontend && npm run build:resident && npx playwright test -c playwright.resident-bills.config.ts -g \"the hour of a turnover\" --workers=1"]
```

For the release notes: "When a home passes from one customer to the next at an hour of a day, the residents' app shows each of them the electricity and the water of their own
hours only, with the hour beside the day. Whoever comes back on the day they left can be registered."

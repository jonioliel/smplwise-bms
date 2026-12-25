# METERS-DIRTY-DATA-2820 - the bill of a meter does not depend on how its reports arrive

Release 2.82, on top of `METER-REPLAY-2820`. Tests that stay, and one small fix. `METERS-DIRTY-DATA-2800` looked at 35 cases once and was never merged; its cases are a table here, with
what is right computed by hand and not taken from what came out.

## The cases, each from the report to the bill

| What happens | By hand | Test |
|---|---|---|
| Every report comes twice, or every minute | 288 kWh | `test_every_report_comes_twice_or_every_minute` |
| Cut off for two hours, and what the gateway kept comes late: in order, after the newest, from the newest back, twice each, all of it twice, shuffled, or not at all | 288 | `test_what_the_gateway_kept_comes_late` |
| The same, from a gateway that sends MWh | 288, and nothing is said | `test_what_the_gateway_kept_comes_late_in_mwh` |
| Cut off for 26 hours, and one number has all of it | 288 in each of the two days and in the one after | `test_a_day_without_readings_is_in_the_day_in_which_it_was_used` |
| False numbers, words, nothing, another unit for one reading or for good (20 cases) | 288 | `test_a_wrong_report_does_not_change_the_bill` |
| The counter begins again, falls for good, or is another one (6 cases) | What can be known, and it is told | `test_what_nobody_can_know_is_told_on_the_bill_and_before_it_is_issued` |
| The clock of the server is an hour or a day ahead for an hour | 288 | `test_the_clock_of_the_server_is_wrong_for_an_hour` |
| The night the clock is moved, to winter and to summer, read or cut off | 25 and 23 kWh, and 24 in the days beside | `test_the_night_in_which_the_clock_is_moved` |
| The customer changes while nothing is read | 350 and 370 kWh | `test_the_customer_changes_while_nothing_is_read` |
| The meter is replaced while nothing is read | 720 kWh in the month | `test_the_meter_is_replaced_while_nothing_is_read` |
| 300 meters of one gateway, cut off for 12 hours, and all of it sent again | 24 kWh each, 240 for ten | `test_a_building_of_three_hundred_meters_that_was_cut_off` |

What each customer and each day used while nothing was read is not known: it is shared evenly over the time, and the meter here counts evenly. The sum is exact.

A fault that these tests find is fixed in a row of its own. The first one is `METER-REPLAY-2820`.

## The empty request

`PUT /api/v1/energy/billing-settings` with `{"auto": {}}`, or with nothing but nulls in it, was accepted: a new revision of the settings and a line in the audit log, and nothing had
changed. It is refused now (422). No screen sends it.

## What ran

See the report of the row.

## Register rows

`management/tasks.json`:

```json
{"id": "METERS-DIRTY-DATA-2820", "title": "The bill of a meter does not depend on the order, the pace or the repetition of its reports", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-REPLAY-2820"], "chapters": [], "screens": [], "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["Each case has a test from the report to the bill, with an amount computed by hand", "300 meters that were cut off together are each counted exactly",
  "A request that changes nothing in the automatic bills is refused"],
 "requirement_ids": ["R-METERS-DIRTY-DATA-2820-1"], "test_ids": ["AT-METERS-DIRTY-DATA-2820-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P2",
 "deliverables": ["smplwise_vms/backend/tests/test_meters_dirty_data_2820.py", "smplwise_vms/backend/smplwise/routers/energy_billing.py", "docs/changes/METERS-DIRTY-DATA-2820.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METERS-DIRTY-DATA-2820-1", "requirement_ids": ["R-METERS-DIRTY-DATA-2820-1"], "task_ids": ["METERS-DIRTY-DATA-2820"],
 "title": "Reports that come twice, late, out of order, wrong or not at all, up to the bill", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meters_dirty_data_2820.py tests/test_elec_climb_hold_2810.py"], "expected": "All tests pass", "status": "NOT_RUN",
 "notes": "The branch run is in the report of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

# METER-LEVEL-MEMORY-2800 - a false number that goes on, and a meter whose limit is too low

Release 2.80, on top of `METER-FALSE-READING-2790`. Electricity and water, the same rules.

## What was still wrong in 2.79

- A false number that **goes on by itself** for an hour (a phase missing from the sum or counted twice, a thousandth, another meter's number) was believed after two
  readings, and the way back was a jump that could be billed.
- A meter whose limit is too low was counted whole, but every reading waited for the next one and every jump was told on the bill. Nobody was told that the limit is wrong.
- A counter that began again under such a load lost the readings that waited, and the bill told only part of them.
- Near zero, a false 0 and a restart look alike. What was dropped was not told.

## What changes

| The meter | 2.79 | 2.80 |
|---|---|---|
| Shows a false number that goes on, and comes back within a week | The way back may be billed | Only what is missing up to its own level is added |
| Measures more than its limit | Counted, one reading late, a jump at each reading | Counted at once after the first proof; one jump on the bill, and one alert until a person sets the limit |
| Begins again under a load above its limit | Up to 3.9 readings lost | At most what it measured between its last reading and the restart, which nobody knows |
| Shows a low number that was dropped and may have been a restart | Not told | On the bill, with what is missing then |
| Jumps by more than fifty times its limit, with no pace that explains it | Billed, and told | **Not billed**, and told with the amount |
| Waits for its next reading for more than an hour | Shown as if it reports | Shown as of its last accepted reading |

**The last line but one changes a meaning**, and was approved before it was made. `test_energy_counter.py::test_jump_that_persists_is_accepted` had 490 kWh in one minute
on a limit of 10 kW counted, because the number stayed. No meter of 10 kW measures that. The test now has 2 kWh, which is still counted, and a new test beside it proves
that 490 kWh is not counted and is told. For the same reason the jump in `test_a_real_jump_is_counted_when_the_meter_goes_on` is thirty times the limit and not a
fifth of the counter.

**The alert** `limit` (`GET /energy/control/alerts`, and the counts of the control page): one for each meter, with the pace that was measured, the limit, and since when. It
stands until a person sets the limit, and comes back only when the meter proves more than the new one. It is on the screen only and has no message.
Water: `measured_lph` and `measured_at` of the meter; its flow alert (`burst`) is as it was.

**A reading that waits** is in the answer of the meter: `held` with its time and number.

## The migration

`0266_meter_measured_pace.sql` (the number is temporary): `measured_kw`, `measured_at` on `energy_meters`; `measured_lph`, `measured_at` on `water_meters`. It is in
`GUARDED_MIGRATIONS`, and a second run finds the columns. An older version ignores them. The files `energy.db` and `water.db` do not change; the new flags of a reading
are bits that an older version does not look at.

## What is still open

- A false number that is as plausible as a true one is counted: two meters that changed places near zero, a third more within what the limit allows. The bill often tells it as a
  reset, without the amount. The independent check has 17 wrong totals in 3,780 invented faults, and none in 450 healthy meters (2.79: 234 and none).
- A clock of the server that jumps far ahead and comes back stops the count until the clock has passed that time. A row of its own.
- The screens: the alert, the field of the limit (settings of the meter and the connection wizard, with a suggestion), the button from the alert to it, and the mark of a
  reading that waits. Not written yet.

## Register rows

`management/tasks.json`:

```json
{"id": "METER-LEVEL-MEMORY-2800", "title": "A false number that goes on adds nothing, and a meter whose limit is too low says so once", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-FALSE-READING-2790"], "chapters": [], "screens": ["#/infra/electricity/control", "#/infra/electricity/meters", "#/infra/water/meters"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A false number that goes on for an hour and comes back adds nothing beyond what the meter measured", "A meter at 3, 20 and 50 times its limit is counted whole, with one jump on the bill",
  "A reading that was not counted and can have been true is on the bill with its amount", "One alert for a meter whose limit is too low, until a person sets the limit"],
 "requirement_ids": ["R-METER-LEVEL-MEMORY-2800-1"], "test_ids": ["AT-METER-LEVEL-MEMORY-2800-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P1",
 "deliverables": ["smplwise_vms/backend/smplwise/services/energy_counter.py", "smplwise_vms/backend/smplwise/services/energy_store.py", "smplwise_vms/backend/smplwise/services/meter_limits.py", "docs/changes/METER-LEVEL-MEMORY-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-LEVEL-MEMORY-2800-1", "requirement_ids": ["R-METER-LEVEL-MEMORY-2800-1"], "task_ids": ["METER-LEVEL-MEMORY-2800"],
 "title": "False numbers that go on, loads above the limit, restarts in doubt, the alert of the limit, and the upgrade", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meter_level_memory_2800.py tests/test_meter_false_reading_2790.py"], "expected": "All tests pass", "status": "NOT_RUN",
 "notes": "The branch run is in the report of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

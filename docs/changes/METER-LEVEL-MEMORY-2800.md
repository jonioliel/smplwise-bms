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
| Goes down and stays there | "Includes a reset", without an amount | On the bill, with how much it went down |
| Begins again | "Includes a reset", without an amount | On the bill, with what was counted since |
| Showed false numbers that rose faster than it did, and came back | Not told | On the bill, with what was counted too much; the steps there and back are not told |
| Jumps by more than fifty times its limit, with no pace that explains it | Billed, and told | **Not billed**, and told with the amount |
| Waits for its next reading for more than an hour | Shown as if it reports | Shown as of its last accepted reading |

**A bill with a doubt waits for a person.** What is missing if the counter began again (`maybe_reset`) and what false numbers added (`overcounted`) are in the dialog
before a bill is issued, with the amount, and are judged like a jump: when together with the jumps they are more than a hundredth of the rest of the bill, the automatic
generation leaves a draft, and a person issues it with a reason. No reading is offered to be taken off: there is no one step to take off.

**Below a hundredth such a bill is issued automatically**, and the amount is still in the dialog and on the bill. This is the rule of a jump, and was decided for both kinds
too. It holds also for the two meters that 2.79 counted whole and this version does not (the list of what is left, below): the one with 3.83 m³ missing is issued without a
person when the rest of its bill is more than 383 m³, the one with 63.47 kWh when it is more than 6,347 kWh.

A meter that fell and stayed low (`level_down`) always waits for a person, as a restart does. The dialog said of it "began again, 0 counted", which was wrong when the
numbers before the fall were the false ones. It now says by how much the meter fell, and that the bill can have up to that much more than it measured. Several of one kind
on one meter are one sentence, with how many and between which days.

**The last line but one changes a meaning**, and was approved before it was made. `test_energy_counter.py::test_jump_that_persists_is_accepted` had 490 kWh in one minute
on a limit of 10 kW counted, because the number stayed. No meter of 10 kW measures that. The test now has 2 kWh, which is still counted, and a new test beside it proves
that 490 kWh is not counted and is told. For the same reason the jump in `test_a_real_jump_is_counted_when_the_meter_goes_on` is thirty times the limit and not a
fifth of the counter.

**The alert** `limit` (`GET /energy/control/alerts`, and the counts of the control page): one for each meter, with the pace that was measured, the limit, and since when. It
stands until a person sets the limit, and comes back only when the meter proves more than the new one. It is on the screen only and has no message.
Water: `measured_lph` and `measured_at` of the meter; its flow alert (`burst`) is as it was.

**A reading that waits** is in the answer of the meter: `held` with its time and number.

## The eight meters that 2.79 counted right and the first version of this row did not

The independent check compares case by case since then, and not only totals. Each rule of the row was switched off alone to find the cause of each case:

| The cause | Cases | What changed |
|---|---|---|
| Three rising readings were taken for the pace of a load. On a register that has only just begun, a number a thousand times too big rises like one | 5: electricity `unit_up` 71 and 276, `gap_week+x1000_hour` 1516; water `x1000_hour` 134 and 184 | The first of the three and all that they add have to be believable as any jump |
| The time was counted from when the number last moved, also where only the last accepted reading says something | 2: water `x1000_hour` 52, electricity `zero_hour` 225 | Counted from the last accepted reading. A number that stood still may have jumped at any time since it last moved |
| The six hours that a jump to more than a hundred times the counter waits were counted to the reading that confirms it | 1: water `unit_up` 295 | Counted to the reading that jumped, as in 2.79 |

The pace that a meter proved, which was the first guess, was the cause of none. The second run found three more, of the first rule and of the way back to a level
from a number that was stuck. All eleven are `test_what_2_79_counted_right_is_counted_right`.

## The migration

`0266_meter_measured_pace.sql` (the number is temporary): `measured_kw`, `measured_at` on `energy_meters`; `measured_lph`, `measured_at` on `water_meters`. It is in
`GUARDED_MIGRATIONS`, and a second run finds the columns. An older version ignores them. The files `energy.db` and `water.db` do not change; the new flags of a reading
are bits that an older version does not look at.

## What is still open

- A false number that is as plausible as a true one is counted. The independent check, 25,200 invented meters (300 of each fault, 1,200 pairs of faults, electricity and
  water), has 159 wrong totals; 2.79 has 1,506. **None that 2.79 counted right is wrong.** 121 of the 159 are told on the bill. The other
  38 are the same 38, with the same amounts, that 2.79 did not tell either (14 of electricity, 24 of water): 9 in a reading that still waits, 29 near zero:

  | The fault | Wrong totals | Told on the bill | The largest |
  |---|---|---|---|
  | A phase counted twice, a third too much, for an hour (`raise_hour`) | 40 | 40 | 2,238 kWh; 823 m³ |
  | Two meters that changed places for good (`swapped`) | 31 | 11 | 1,652 kWh; 49 m³. Of the 20 that are not told the largest is 21 kWh and 15 m³: near zero the step to the other meter is an ordinary one |
  | Two faults in one meter | 30 | 28 | 141,439 kWh; 21,678 m³ |
  | The unit changed for good, a thousand times up (`unit_up`) | 13 | 13 | 1,991,737 kWh; 119,887 m³ |
  | The unit changed for good, a thousand times down (`unit_down`) | 10 | 1 | 101 kWh; of the 9 that are not told, 0.02 kWh and 0.004 m³ |
  | Two meters that changed places for an hour | 9 | 9 | 2,335 kWh; 57 m³ |
  | A clock that moved | 7 | 0 | 27 kWh; 2.6 m³ are missing, in a reading that still waits |
  | Replaced, stuck, a digit, a thousandth, a thousand times or a zero for an hour | 19 | 19 | 1,099 kWh; 2,432 m³ |

- Two of the 25,200 were counted whole by 2.79 and are not now. The bill tells exactly what is missing in both, and waits for a person unless that is less than a hundredth
  of it (above): a jump of more than fifty times the limit (3.83 m³, the meaning that was changed above), and a meter that began again, was wrong for an hour and by then
  had passed its old number (63.47 kWh).
- 16 that were wrong in 2.79 too are further from the truth now, 13 of them told on the bill. In 12 of them what is told is on the right side. In the
  thirteenth, a meter that was replaced while its last reading waits, the 0.23 m³ too much that are told are right, and the 1.2 m³ of the refused final reading are not on the bill
  (the next line). The largest: a water meter
  that stood still for 12 hours and then showed a thousandth for an hour. 2.79 counted 9.6 m³ too much; now 250.3 m³ are missing, and the dialog says that a jump of 259.9 m³ was
  not counted. Where false numbers added energy (`overcounted`) the amount is exact.
- A meter that is replaced while its last reading waits: the final reading that is typed is not counted when it is above the limit. The list of
  the typed readings of the meter says that no usage was added; the bill does not say how much. A row of its own: `METER-REPLACE-REFUSED-READING-2800`.
- 640 healthy meters with a limit that is too low: none is counted above its use, none is counted less than in 2.79. In 24 of the 320 whose use is small more than 1% is
  missing and no alert says so, as in 2.79.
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

# METER-LEVEL-SPEED-2810 - the level memory of a meter costs nothing on a plain reading, and a bill says what it cannot explain

Follows `METER-LEVEL-MEMORY-2800`, for 2.81. **Partial:** the three parts are written; most of the tests did not run yet. No migration.

## 1. The time that a reading takes

Measured for 2.80 on the test server, 300 meters, processor time for five minutes: one look that stores a reading, and four between that store nothing. The tree without
`METER-LEVEL-MEMORY-2800` (`a723eb3f0`) and the one with it (`597014fef`) looked in turn.

| 300 meters, five minutes | Before | With the level memory |
|---|---|---|
| Ordinary | 65 ms | 78 ms (+21%) |
| All 300 show a thousand times too much | 53 ms | 249 ms |
| All 300 show zero | 41 ms | 106 ms |

**The cause of the ordinary part.** The statements on the database are as many as before. Every reading made three copies of the state of its meter (`dataclasses.replace`) where it made one,
also when nothing was held and nothing remembered. The smallest change was to leave out the copy that empties a list that is empty already, which by estimate takes off a third of it.

**What changed instead.** `energy_counter.process` has a short way for a plain reading: nothing held, no level and no pace remembered, no new `last_reset`, and a step that the limit allows. It
makes one new state and says what the rules say. All other readings go to the rules (`_decided`), which did not change. `energy_store._apply_one` reads the two times of the cursor once.

`test_the_short_way_of_a_plain_reading_says_what_the_rules_say` compares the two on 20,000 states and readings around every condition. Each condition that was taken out by hand made it fail.

**Not changed:** a meter that shows false numbers reads its last week, about 0.7 ms for each reading that is stored, once in five minutes.

**What ran:** the comparison above, on the workstation. NOT_RUN: everything else, and the time after the change.

## 2. A difference that nobody can explain

Since 2.80 an electricity bill gives a calibration or a manual reading as the cause only when there is one, and a consumption that differs from its readings without any known cause was not told
at all. It is told again, without a cause:

- "The usage of meter X (1071.00 kWh) differs from the difference of its readings (1050.00 kWh). The bill follows the measured usage."
- After a false jump was taken off: "Apart from what was taken off because of a false jump, the usage of meter X differs by 21.00 kWh from the difference of its readings. ..."

It is not said when another note tells why: a ratio that changed inside the bill, what false numbers added too much, or part 3. The water bill never had this sentence, and has none now.

## 3. A reading of the bill that is a false number

A bill that begins or ends among false numbers prints one as its opening or closing reading, beside the fixed sentence that the consumption is the end less the beginning. Once the counter was
back at its level, the bill of electricity and the one of water say it: "The opening reading of meter X is a false number that the meter showed, so its usage is not the difference of the
readings. The bill follows the measured usage." The same for the closing reading, and for both. The code of the note is `reading_false`. The sum of the bill does not change.

- A bill that was computed before the counter was back does not say it, because nobody knew it then; computed again it does. An issued bill stays as it is.
- It is known only while the readings are kept.
- The readings are asked only when the consumption is not exactly the difference of the two readings, so an ordinary bill does nothing more than before.

`tests/test_bill_unexplained_2810.py`. **NOT_RUN** so far. The register row and the full gate: not yet.

## Register rows

`management/tasks.json`:

```json
{"id": "METER-LEVEL-SPEED-2810", "title": "The level memory costs nothing on a plain reading, and a bill says what it cannot explain", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-LEVEL-MEMORY-2800"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A plain reading comes to what the rules come to, with one copy of the state", "A consumption that differs from its readings without a known cause is said without a cause",
  "An opening or closing reading that is a false number is said to be one, on the bill of electricity and on the one of water"],
 "requirement_ids": ["R-METER-LEVEL-SPEED-2810-1"], "test_ids": ["AT-METER-LEVEL-SPEED-2810-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P2",
 "deliverables": ["smplwise_vms/backend/smplwise/services/energy_counter.py", "smplwise_vms/backend/smplwise/services/energy_billing.py", "docs/changes/METER-LEVEL-SPEED-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-LEVEL-SPEED-2810-1", "requirement_ids": ["R-METER-LEVEL-SPEED-2810-1"], "task_ids": ["METER-LEVEL-SPEED-2810"],
 "title": "The short way of a plain reading, and what a bill says of a difference and of a false reading", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_energy_counter.py tests/test_bill_unexplained_2810.py"], "expected": "All tests pass", "status": "NOT_RUN",
 "notes": "The branch run is in the change document of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

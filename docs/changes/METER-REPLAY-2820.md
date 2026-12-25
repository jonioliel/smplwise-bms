# METER-REPLAY-2820 - old readings that a gateway sends once more are not counted again

Release 2.82. Electricity and water, the same rules. Built on `METER-LEVEL-MEMORY-2800`.

## What was wrong

The server keeps the last number of every counter and looks at it once a minute. What it writes has the time of the look, not the time at which the meter was read. So a
gateway that was cut off, sends its newest reading when it is back, and then sends all the old ones once more, slowly and from the oldest to the newest, looks like this:

1. The newest number: the time without readings is counted, which is right.
2. The oldest number, far below: the counter seems to have fallen.
3. The next old number, a little higher: the fall is believed, and the counter is counted on from the low level. The same energy is counted a second time.
4. The live number again: the counter is back at its level. What was counted too much stays, and is told.

A meter of 12 kW, cut off from 08:20 to 10:20, one old reading a minute. By hand the day has 288 kWh.

| Release | The bill of the day | What the office is told |
|---|---|---|
| 2.79 | 312 kWh | A reset and a jump, on the bill |
| 2.80, 2.81 | 306 kWh | "Up to 18.00 kWh more than it measured were counted", on the bill and in the dialog before it is issued |
| This row | 288 kWh | Nothing, because nothing is wrong |

**In 2.80 and 2.81 an automatic bill waits for a person only when the doubt is more than a hundredth of the bill** (the rule of `METER-LEVEL-MEMORY-2800`). In a bill of a
month, 18 kWh of 8,640 are below that: such a bill is issued automatically, with the amount written on it.

It does not happen when the old readings all come between two looks, when they come from the newest to the oldest, when they come before the newest one, or when the meter has
a sensor that says when it was read (`meter_discovery.FRESH_S`). By the code, a gateway that reads its meters itself and keeps nothing does not send old readings. Which
gateways at customer sites do was not checked on equipment.

## The rule

A number that waits after a fall, and the next one, are **old reports** when all of these hold:

- both are numbers that the counter went through in a time without readings (more than 16 minutes) that was counted when it ended;
- they rise **more than twice as fast** as the meter did in that time;
- no more time passed since it ended than it lasted, and 16 minutes;
- a counter that began again would not show them (a tenth of its number or less).

Old reports wait and count nothing. The live number then goes on from the level that was counted.

**When it is not clear, nothing is guessed.** A counter that really fell rises at its own pace. It is counted from the low level, and told, exactly as before this row. If it
rises faster than that:

- it is still below its old level when the time is over: it is counted from where it fell to, and all that waited is counted with it;
- it climbs past its old level before that: what is missing if it really fell is told with its amount (`maybe_reset`), on the bill and before it is issued.

A meter that was replaced, a counter that began again, a rebase and a return to an older level all end what was known about the time before them.

No migration, no new setting, no new text. The new bit `F_OLD` (32768) is written on the readings that waited. An older release that reads them takes them for noise, which they are to it.

## What is still open

- **A replay at less than twice the pace of the meter** is counted twice and told, as in 2.80: it cannot be told apart from a counter that fell.
- **Old readings from before the time without readings.** When the first one that is sent is lower than the last reading before the cable was out, the rule does not hold, and it is counted as in 2.80.
- **The sentence of the doubtful case** is the one that exists: "If it began again then, {amount} were not counted". The amount is right; "began again" is not exactly what happened.
- **The hundredth.** The doubtful case follows the same threshold as every other doubt, so in a large bill it is told and does not stop an automatic issue.
- What was counted twice before the update stays as it was counted. Nothing in the past is changed.

## What ran

See the report of the row. The review of the money rules is required before the merge.

## Register rows

`management/tasks.json`:

```json
{"id": "METER-REPLAY-2820", "title": "Old readings that a gateway sends once more after it was cut off are not counted again", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-LEVEL-MEMORY-2800"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/water/meters"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["The time without readings is counted once, for electricity and for water, up to the bill", "A counter that fell, began again or was replaced is counted as before",
  "What may be missing in a doubtful case is told with its amount before the bill is issued"],
 "requirement_ids": ["R-METER-REPLAY-2820-1"], "test_ids": ["AT-METER-REPLAY-2820-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P1",
 "deliverables": ["smplwise_vms/backend/smplwise/services/energy_counter.py", "smplwise_vms/backend/smplwise/services/energy_store.py", "docs/changes/METER-REPLAY-2820.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-REPLAY-2820-1", "requirement_ids": ["R-METER-REPLAY-2820-1"], "task_ids": ["METER-REPLAY-2820"],
 "title": "Old readings that are sent once more, and counters that really fell, up to the bill", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meter_replay_2820.py"], "expected": "All tests pass", "status": "NOT_RUN",
 "notes": "The branch run is in the report of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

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

Numbers below the counter are **old reports** when all of this holds:

- The counter went through the first of them in a time without readings (more than 16 minutes) that was counted when it ended. They may go on from there up to the live number: a
  gateway can begin to send them after a few live readings. A number that a person typed meanwhile does not end that time.
- A counter that began again would not show them (a tenth of its number or less).
- They begin where that time began (its first tenth) or go on from the last old one when live readings come in between, or they rise more than twice as fast as the meter did in it.
- They can still be on their way (below).

They wait and count nothing. The first number that is exactly the old level can be the last old one, and waits for the next.

**How long they wait.** No longer than the time without readings was, and **four hours** at most. Only numbers that begin where it began *and* rise more than twice as fast as the meter did
wait longer: 24 hours at most. While they wait nothing is counted, and a leak or a high use of that meter is not seen. Four hours are
enough for a cable that was out for eight hours and old readings at twice the pace of the meter, and a leak that begins at that moment is still seen on the same day. The longer wait is for a cable that was out for days: one reading a minute, read each five minutes, needs 24
hours for five days. A counter that really fell can wait that long only if it also uses more than twice what it used before, and then it is through at the latest after half of that time.
A gateway that is cut off again goes on with the first time after the second.

Waiting loses nothing. What comes next decides:

| What comes next | What it is | The bill |
|---|---|---|
| A number below the old level that is not of such a time, or the end of the wait | A counter that fell | Counted from where it fell to, all that waited too, and told (`level_down`), as before this row. When it fell more than once meanwhile, each part is counted |
| The old level or above, in line with the numbers that waited, which rose like the meter | A counter that fell and climbed back by itself | The same |
| The old level or above, after numbers that rose from the start of that time faster than the meter did, and it is where the meter would be by now (at least three quarters of its use in that time were added while they waited) or came in one step; or numbers that rose faster than its limit allows | Sent once more | Counted on from the old level. Nothing is told |
| The old level or above, and it can be either | Not known | Counted on from the old level, and what is missing if it fell is told with its amount, on the bill and before it is issued, when it is more than a hundredth of what the meter used in the bill |

A meter that was replaced, a counter that began again, a rebase and a return to an older level all end what was known about the time before them.

No migration, no new setting, no new text. The new bit `F_OLD` (32768) is written on the readings that waited. An older release that reads them takes them for noise, which they are to it.

## What is still open

- **A replay that is as slow as the meter was, or slower,** can be counted twice and is told, as in 2.80: it cannot be told apart from a counter that fell. So is one that begins later, or
  goes on for longer, than the time without readings lasted.
- **A counter that fell to the start of that time and climbed fast** sends the same numbers as a replay. What tells them apart is where the meter is afterwards: it lost the time in which it
  climbed. When the use changed at that moment, this says the wrong thing. If the meter used less, a replay that is counted right is a doubt, and is told only in a bill in which it matters: more
  than a hundredth of what the meter used in it. If it used much more, a fall can be taken for a replay and is not told (the experiment below has two).
- **While old reports wait** nothing is counted and no leak is seen, for the hours above. A bill that ends meanwhile says that a reading waits.
- **A meter that was replaced while nothing was read, and the gateway then sends the old numbers of the one that was taken out:** they are far above the new one and look like a jump.
  As in 2.81 all but two of them are counted, and exactly that amount is told.
- **Old readings from before the time without readings.** When the first one that is sent is lower than the last reading before the cable was out, the rule does not hold, and it is counted as in 2.80.
- **The sentence of the doubtful case** is the one that exists: "If it began again then, {amount} were not counted". The amount is right; "began again" is not exactly what happened.
- **The hundredth of the whole bill**, above which an automatic bill waits for a person, is not changed. A doubt of one meter among many can be told and still not stop it.
- What was counted twice before the update stays as it was counted. Nothing in the past is changed.

## An experiment with invented meters

1,000 meters with a load that changes at random between 0.2 and 60 kW, read each 1, 5 or 15 minutes, cut off for 30 minutes to 10 hours, for one day. The rules alone, not the bills:

| | The rules of 2.81 | This row |
|---|---|---|
| 528 whose old readings were sent again: counted too much | 325 | 26, all told |
| 528 whose old readings were sent again: counted right and nothing asked | 121 | 396 |
| 472 whose counter really fell: something is missing and nothing says so | 15 | 17 |

The two: 25.2 kWh, after which the meter used eleven times what it used before, and 2.6 kWh.

With a steady use, cut off for one to ten hours, at five paces, and beginning at once to an hour later (100 cases): 98 are right and ask nothing. The other two begin an hour after a cut
of an hour, and are counted twice and told, as in 2.81.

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

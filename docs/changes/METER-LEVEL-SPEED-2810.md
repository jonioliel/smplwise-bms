# METER-LEVEL-SPEED-2810 - the level memory of a meter costs nothing on a plain reading, and a bill says what it cannot explain

Follows `METER-LEVEL-MEMORY-2800`, for 2.81. **Partial:** part 1 is written; parts 2 and 3 are not started. No migration.

## 1. The time that a reading takes

Measured for 2.80 on the test server, 300 meters, processor time for five minutes: one look that stores a reading, and four between that store nothing. The tree without
`METER-LEVEL-MEMORY-2800` (`a723eb3f0`) and the one with it (`597014fef`) looked in turn.

| 300 meters, five minutes | Before | With the level memory |
|---|---|---|
| Ordinary | 65 ms | 78 ms (+21%) |
| All 300 show a thousand times too much | 53 ms | 249 ms |
| All 300 show zero | 41 ms | 106 ms |

**The cause of the ordinary part.** The statements on the database are as many as before. Every reading made three copies of the state of its meter (`dataclasses.replace`) where it made one,
also when nothing was held and nothing remembered. The smallest change was to leave out the copy that empties a list that is empty already, which takes off about a third of it.

**What changed instead.** `energy_counter.process` has a short way for a plain reading: nothing held, no level and no pace remembered, no new `last_reset`, and a step that the limit allows. It
makes one new state and says what the rules say. All other readings go to the rules (`_decided`), which did not change. `energy_store._apply_one` reads the two times of the cursor once.

`test_the_short_way_of_a_plain_reading_says_what_the_rules_say` compares the two on 20,000 states and readings around every condition. Each condition that was taken out by hand made it fail.

**Not changed:** a meter that shows false numbers reads its last week, about 0.7 ms for each reading that is stored, once in five minutes.

**What ran:** the comparison above, on the workstation. NOT_RUN: everything else, and the time after the change.

## 2. A difference that nobody can explain

Not started. Since 2.80 a bill gives a calibration or a manual reading as the cause only when there is one. A consumption that differs from its readings without any known cause is not told at all.

## 3. An opening reading that is a false number

Not started. A bill that begins among false numbers prints the false number as its opening reading, beside the fixed sentence that the consumption is the end less the beginning. The sum is right.

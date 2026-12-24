# METER-CLOCK-JUMP-2810 - the count of a meter goes on when the clock of the server is corrected

Release 2.81. Electricity and water. No migration, no new setting. Registered until now as `METER-CLOCK-JUMP-2800`.

## 1. What was wrong

Every reading is kept at the time the clock of the server showed. A reading at a time that is not after the last one is not counted.

- **The clock ran ahead and was set right.** The readings taken meanwhile were kept at times that had not come yet, and nothing was counted until the clock passed the last of
  them: a clock that was two days ahead for an hour stopped every meter for two days. Then all of it was counted at once, in the wrong day, and as a jump.
- **While it was ahead** the hourly cleaning deleted by age. With a clock that is years ahead everything is old: the readings, the quarter hours and the daily totals.
- **The clock was behind and was set right:** nothing was lost and nothing was counted twice, and it stays so.

## 2. The rule (`services/meter_clock.py`)

When the time is more than 20 minutes before the last look, the readings of all the meters are asked once whether the clock had been ahead. All of these must be true:

1. **A hole.** A server that runs keeps a reading of each meter every quarter of an hour. When the clock ran ahead by J nobody read anything for J. The time now is inside the hole
   again, or the correction is as long as the hole.
2. **Nobody lived through it.** Over the hole the meters counted what they count in a few minutes, and not in J.
3. **It fits.** The readings after the hole fit in the time that really passed since it began.

Then the readings after the hole are moved back by J, and the counter rules go over them again at their right times. They are the same readings and the same energy; only the
time changes. The look that found it is counted like any other. The audit log has one row (`energy.clock.corrected`, `infra.water.clock.corrected`) with the number of the meters
and the seconds.

Otherwise nothing is moved, and the counter waits for the clock as before. This is what happens when the clock is **behind** (a server that starts with an old clock): the time
was read already, there is no hole, and the next right reading closes the gap.

**What is never moved:** a meter with an issued bill that charges time after the hole began; a meter that was replaced, or had a reading typed by a person, while the clock was
ahead; a meter whose stored energy is not exactly what its readings say (checked first, quarter hour by quarter hour). These wait, as before. Nothing of theirs is lost.

**Nothing is deleted for its age** while the readings of the last seven days show that the clock is ahead: both cleaning jobs answer `skipped: clock`.

**Summer and winter time:** the kept times have no summer hour. A day of 25 or 23 hours has what the meter counted in it, as before.

## 3. By hand, against the system

12 kW, 1 kWh every five minutes, 288 kWh a day. At 10:00 of 1.12 the clock goes two days ahead, and at 11:30 it is set right.

| kWh | By hand | 2.80 | 2.81 |
|---|---|---|---|
| Counted today at 11:30 of 1.12 | 138 readings of 1 = 138 | 119.3 | 138.0 |
| 1.12, when it ended | 288 | 119.3 | 288.0 |
| 2.12, when it ended | 288 | 0.5 | 288.0 |
| 3.12, when it ended | 288 | 744.2 | 288.0 |
| The three days together | 864 | 864.0 | 864.0 |

The tests compare every quarter of an hour with the same meter on a server whose clock was never wrong: equal, for a clock that was ahead by one hour, three hours, a day and forty days,
for one minute, half an hour and more than three hours, in electricity and in water. When the server was off during the correction, how long is not known, and the times are right
to a quarter of an hour; the energy is exact.

## 4. Beside METER-LEVEL-MEMORY-2800

That row (2.80) counts what was used while the clock was behind the last reading, as soon as the clock passes it. It stays, for everything that is not moved here, and for a
clock that was ahead by less than 20 minutes. The two do not touch the same lines but one: the look at the readings comes before `_apply_one`.

Merging with METER-UNIT-FLIP-2810 (both rows are from the same time) stops in the end of `sample_once` of the two samplers: the pause of a meter whose unit changed goes away
(that row removed it), and the lines about `moved` stay, before the `return` of that row. Both imports of `energy_store.py` stay.

A trial merge with the 2.80 train (`aef8844e6c`; nothing was committed) stops at the same call in both samplers. `store.apply(...)` is the one of this row, with who was billed until when,
and the line `meter_limits.record(...)` of the train comes right after it. Then the lines about `moved`. In `energy_store.py` both imports stay.

## 5. Known limits

- A meter that was connected while the clock was ahead has no reading from before, so it waits for that time.
- The history of the measurements (power, voltage) and the alerts that were written while the clock was ahead keep their times.
- A bill that was issued by itself while the clock was ahead stays, like every issued bill. Its meters are not moved.
- A counter of very coarse steps (10 kWh), alone on the server, may make its step just over the hole. Then it waits, as before.
- A clock that is years ahead for more than seven days: the cleaning goes on after them.

## 6. Tests

What ran (24.12, on the test server):

- `tests/test_meter_clock_jump_2810.py`: 109 pass. The same file on 2.80 is red: 80 of 109 fall. The 29 that pass there are where nothing was wrong
  or nothing may move: a clock that is behind (20), a server that was off, days of 23 and 25 hours, a gateway with its own clock, a meter that was replaced meanwhile, energy that is not what
  the readings say, and one random clock in both media.
- The bills of the three days fell twice before that, each time by what the test expected; the code did not change. First its gateway had a right clock of its own, so nothing was kept at a
  wrong time and there was nothing to move. Then it looked at two minutes of every five, and the correction in the audit log was 3 minutes short. In both the energy at 11:30 was right
  (138.0 kWh). Now one clock for both and a gateway with its own are two cases, and the look is every minute, as on a server.
- The neighbours (the store, the counter, bills, ratio, water, false readings, restore): 570 pass, 2 skipped. 2 more fell because the copy on the test server had no `contracts/`
  folder, which they read. That is not a result of the code; both again with the folder: NOT_RUN, in the queue.

## 7. Release notes

- **עברית:** כששעון השרת היה מקדים ותוקן, מוני החשמל והמים ממשיכים להיספר מהקריאה הבאה. הצריכה נרשמת ביום שבו באמת נמדדה, ושום נתון ישן לא נמחק בזמן שהשעון מקדים.
- **English:** When the clock of the server ran ahead and was set right, the electricity and water meters go on with the next reading. The consumption is in the day in which it
  was measured, and nothing old is deleted while the clock is ahead.

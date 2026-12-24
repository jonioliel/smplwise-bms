# METER-UNIT-FLIP-2810 - a reading in another unit does not stop a meter

Release 2.81. Electricity and water. No migration, no new setting, no new kind of alert.

## 1. What was wrong

A meter is registered with the unit its source shows (kWh). One reading in another unit (a gateway that restarts, an integration that was updated) paused the meter in the same
minute: `status = paused`, `status_reason = unit_changed`. Nothing said so but the word "paused" on the card of the meter, and nothing was counted until a person turned the meter
on again. The energy itself was not lost, the counter goes on, but the next reading put all of it at once in the days between.

## 2. The rule (`services/meter_unit.py`)

**The program never pauses a meter because of a unit.**

| The reading | What is done |
|---|---|
| The unit of the meter, also in another spelling | As before |
| Another unit of energy, written beside the number (Wh, kWh, MWh, GWh, TJ and so on; in water L, m³, ft³, gal) | Converted. The number is used when it goes on from the last accepted reading |
| The same number as always, and only the word beside it is another | Refused: in its own unit it goes on from the last reading, converted it is a thousand times that |
| A converted number that does not go on from the last reading | Refused |
| A unit that measures no energy (W), or none | Refused |

A refused reading changes nothing. The next one that is used closes the gap with the exact difference of the counter, so nothing is lost and nothing is invented.

**A number with few digits.** 150.02 MWh says no more than "between 150,010 and 150,030 kWh". What is counted is the number less one step of its last digit: what the meter has
counted for certain. The rest comes with the next reading that says more. A meter that changed to such a unit for good is therefore up to one step behind, never ahead.

**What is said.** A single refused reading is not said: nothing is missing. When readings are refused for longer than the meter may be silent, it is "not reporting", and the
alert for that names the reason: "the readings come in W and are not counted, for 65 min". It is the alert that already exists, with its settings and its messages; the
answer of the server has the unit in `other_unit`. It ends by itself with the next reading that is used.

**Meters that 2.79 or 2.80 paused for this reason** go on with the first look of the sampler, with a row in the audit log (`energy.meter.resume`, `infra.water.meter.resume`,
reason `unit_changed`). A meter that a person paused stays paused.

A bill that was issued is not touched: its numbers are kept with it, and the readings of its period are not changed.

## 3. By hand, against the system

The meter counts 12 kW from 150,000 kWh: 1 kWh every five minutes, 288 kWh a day. At 01:40 it stands at 150,020.0 and its last accepted reading is 150,019.0.

| What it shows at 01:40 | By hand | The system | The day |
|---|---|---|---|
| 150.020000 MWh | 150.020000 x 1,000,000 = 150,020,000 Wh; 1,000 more than before | 1.0 kWh at 01:40 | 288.0 |
| 150.02 MWh | from 150,010 to 150,030 kWh, and 150,019 is inside: it says nothing new | refused; 2.0 kWh at 01:45 | 288.0 |
| 150 MWh | from 149,000 to 151,000 kWh: the same | refused; 2.0 kWh at 01:45 | 288.0 |
| 150020000 Wh | 150,020,000 Wh | 1.0 kWh at 01:40 | 288.0 |
| 150020.0 MWh | a thousand times the counter; as kWh it is 1 more than before | refused; 2.0 kWh at 01:45 | 288.0 |
| 3100 W | no energy | refused; 2.0 kWh at 01:45 | 288.0 |
| W from 01:40 to 05:00 | 150,060 - 150,019 = 41 kWh at 05:00 | alert at 02:40; 41.0 kWh at 05:00; the alert ends | 288.0 |

The same meter in 2.80: 19 kWh, and then nothing until a person turns it on.

## 4. Known limits

- The first reading of a new counter is not taken from another unit: there is nothing it could go on from.
- A counter that begins again every day (`last_reset`) and changed its unit for good is refused, and said.
- A meter that changed for good to a unit of very few digits (whole MWh) is counted in steps, and between them it may be "not reporting" for a while.
- One reading in another unit in the very minute in which a counter begins again is refused; the restart is counted from the next one.

**Found here, and closed in 2.81 by SILENT-METER-QUARTER-2810:** the bill stops at the beginning of that quarter hour, and the two bills of the test have all of the 576 kWh. What follows is how it
was in 2.80. **A bill that ends at the last reading of a silent meter loses a part of one quarter of an hour.** It is in 2.80 as well, for every meter, whatever its unit, and this row
does not change it. The bill ends at the last reading, and the next one goes on from there (`energy_consumption.meter_window`, `carried_from`). When that reading is inside a quarter of an
hour, the store divides the energy of that quarter by time, each time as it is at that moment (`EnergyStore._sum_rows`). By hand, with the meter of the test: the last reading is at 23:50.

| | The quarter hour 23:45 to 24:00 has | The bill takes |
|---|---|---|
| The first bill, issued at 00:05 | 0.909 kWh, all of it before 23:50 | 5 of 15 minutes: 0.303 |
| The second bill, a day later | 0.909 + 2.222 = 3.131 kWh | 10 of 15 minutes: 2.087 |
| Together | 3.131 kWh | 2.390, so 0.741 kWh are on no bill |

What is lost is what came later into that quarter hour, times the part of it that was before the last reading. It is never billed twice, and it is at most a quarter of what the meter counts
in a quarter of an hour at a steady load. A bill that ends at the beginning of that quarter hour, with the next one going on from there, would lose nothing. That changes where the bills
of all silent meters end, so it got a row of its own.

## 5. Tests

`tests/test_meter_unit_rules_2810.py` (the rule itself, with random numbers against the exact value) and `tests/test_meter_unit_flip_2810.py` (the sampler, the store, the
consumption, the alert and a bill, electricity and water).

What ran (24.12, on the test server, and the same or parts of it on the PC):

- `tests/test_energy_api.py`, `tests/test_water_meters_s1.py` and neighbours of theirs in one run: 430 pass, 2 skipped (the list of the other files was not kept).
- `tests/test_meter_unit_rules_2810.py`: all pass (56). An earlier run of the random meters fell in most of the seeds: the test began the count before the first reading, so it expected the few Wh
  of the step before it. The 19 meters that finished had exactly the energy from the first reading to the last. The test begins with the first reading now, and has 15 seeds for
  each medium instead of 40 because of its time.
- `tests/test_meter_unit_flip_2810.py`: 33 of 34 pass, in one run with the rules (89 of 90). The one that fell is a meter of two digits that changed for good: its two bills have 575.26 of
  576 kWh. That is the open point of section 4, worked out there. The test now asks the meter itself for the two days (576 kWh) and has the difference of the bills as a number. That
  corrected test passes, and the whole file with the wire types, the texts and the water meters: 99 pass, at `b5bddbc48b`.
- The same file on 2.80 is red: 31 of 34 fall, "290.0 == 1800.0" litres and a meter that is paused.
- Types of the app and of the tests, and eslint of the 7 files that changed: clean.
- More neighbours of the row in one run on the test server: 205 pass. ruff of the product code: clean.

## 6. Merging with 2.80

A trial merge with the 2.80 train (`aef8844e6c`; nothing was committed) stops in these places. The board, the status page and the generated client types are made again by their scripts.

- `energy_sampler.py`, `water_sampler.py`: the pause of a meter whose unit changed goes away with its list `unit_changed`. The line `meter_limits.record(...)` of the train and its `scale`
  (corrected ratios) stay, and so does the part about `stopped` of this row. The `return` is the one of this row (`resumed`).
- `energy_store.py`, `water_sampler.py`: both imports stay.
- `meter_alerts.py`: the alerts of the train that a limit is too low stay, and each `out(r)` becomes `out(r, units.get(r["id"]))`. The page of old alerts collects its rows in `found` first,
  and then `_by_time([...] + more_of)`.
- `wire/energy_control.py`, `meter-control/data.ts`: both fields stay, `limit` and `other_unit`.

With METER-CLOCK-JUMP-2810: see section 4 there.

## 7. Release notes

- **עברית:** קריאה שמגיעה ביחידה אחרת (למשל MWh במקום kWh) לא עוצרת יותר את המונה. אם היחידה כתובה, הקריאה מומרת. אם אי אפשר לסמוך עליה, היא לא נספרת, המונה ממשיך
  מהקריאה הבאה, ואם זה נמשך ההתראה אומרת באיזו יחידה הקריאות מגיעות. מונה שנעצר בגלל זה בגרסה קודמת חוזר לפעול לבד.
- **English:** A reading that comes in another unit (MWh and not kWh, for example) no longer stops the meter. When the unit is written it is converted. When it cannot be
  relied on it is not counted, the meter goes on with the next reading, and if it lasts the alert names the unit. A meter that an earlier version stopped for this goes on by itself.

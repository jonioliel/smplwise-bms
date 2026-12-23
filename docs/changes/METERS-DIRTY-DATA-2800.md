# METERS-DIRTY-DATA-2800 - what a meter in the field sends when something goes wrong, and what becomes of it

A check, not a change: no code of the product is touched. Work in progress, not to be merged.

One invented electricity meter for one day, 35 times: 1 kWh each five minutes (288 kWh in the day), a limit of 100 kW, 150,000 kWh on it. The gateway reads it every five
minutes. The fault begins at the reading 100, 08:20. Each case goes through the server up to the bill of the day. `tests/test_meters_dirty_data_2800.py`; the results are of
the build server on 23.12, with the counting of `METER-LEVEL-MEMORY-2800` (`c85c654300`). No real meter, site or gateway.

## In short

- 28 of the 35 bills are right to within 1 kWh. The other 7 say something on the bill.
- **One is a real gap:** a unit that is wrong for a single reading stops the meter until a person starts it, and no alert says so (proposal 1).
- Two sentences name a cause that is not there (proposals 2 and 5).
- 300 meters that go wrong together are each counted exactly, and a look at all of them takes less than a second.

## The cases

"Stored" is what the counter wrote beside its readings. "Shown" is the state and number of the meter at the end of the day. No case sent a message to anybody.

| What the meter sends | Stored | Shown | Billed | Said on the bill | Alert | Verdict |
|---|---|---|---|---|---|---|
| Nothing wrong | | reports, 150,288 | 288 | | | Right |
| 0, one reading; 0 for an hour | held, dropped | the same | 288 | | | Right |
| A thousand times the number, one reading; for an hour, going on | held, dropped | the same | 288 | | | Right |
| Half, one reading; for an hour, going on | held, dropped; in the hour also believed and taken back | the same | 288 | | | Right |
| A thousandth, one reading | held, dropped | the same | 288 | | | Right |
| Less by 0.5, one reading | | the same | 288 | | | Right |
| Less by 5, one reading | held, dropped | the same | 288 | | | Right |
| Less by 5, and stays | held, lower level | 150,283 | 287 | Fell by 4, and goes on from the lower number | | Right: the use of one reading is not known |
| More by 5, one reading | accepted, then a lower level | 150,288 | **292** | Fell by 4, and goes on from the lower number | | 4 too much. The meter can have measured it (proposal 4) |
| More by 40, one reading | held, dropped | 150,288 | 288 | | | Right |
| More by 40, and stays | held, jump | 150,328 | **328** | Includes a jump of 41 | | Nobody can know; told |
| The same number for five hours | held, jump | 150,288 | 288 | Includes a jump of 60 | | Right, but the jump is what it used in the five hours (proposal 5) |
| Empty for an hour | counted when it is back | 150,288 | 288 | | | Right |
| "unavailable" for an hour | the same | 150,288 | 288 | | | Right |
| "unavailable" for five hours | the same | 150,288 | 288 | | Silent, 08:16 to 13:20 | Right |
| A word, "nan", "inf", or less than nothing, one reading | the same | 150,288 | 288 | | | Right |
| A thousandth from now on: MWh in the number and kWh in the unit | held, lower level | 150.288 | **99.19** | Fell by 149,948.90 | | 189 missing. Said, but not what is wrong (proposal 2) |
| The unit becomes MWh, with its number, from now on | | **paused**, 150,099 | **99** | Does not report since 08:16; what is used after it is in the next bill | none | Counts again when a person replaces it (proposal 1) |
| The unit is MWh for one reading | | **paused**, 150,099 | **99** | the same | none | **A gap** (proposal 1) |
| The counter begins again | held, reset | 188 | 287 | Includes a reset | | Right: the use of one reading is not known |
| Another meter, 12 kWh on it | held, reset | 200 | **299** | Began again, 12 counted since | | 12 too much; told |
| Another meter, 9,000 or 60,000 on it | held, lower level | 9,188; 60,188 | 287 | Fell by 141,099; by 90,099 | | Right |
| Another meter, 150,300 on it | held, jump | 150,488 | **488** | Includes a jump of 201 | | 201 too much; told (proposal 3) |
| Another meter, 190,000 on it | held, not counted | 190,188 | 287 | Jumped by 39,901, not counted | | Right |
| The clock of the server an hour ahead, or a day, for an hour | counted when the clock is back | 150,288 | 288 | | **Silent**, 08:16 to 09:20 | The bill is right, the alert is false (proposal 6) |
| The clock ten minutes back, and stays | | 150,288 | 287.4 | The use differs from the readings, 288.00, because of a calibration or a manual reading | | The day is not over by this clock. There was no calibration and no manual reading (proposal 5) |
| Two looks in one second | | 150,288 | 288 | | | Right |

300 meters with a week of readings, all of them wrong together: a thousand times the number for ten minutes, then 0, then nothing. A look at all of them takes 6 to 9 ms in the
middle and 926 ms at the longest (the server looks once a minute). Each is counted exactly, 48 kWh.

## Proposals, not built

The first was approved with stricter conditions, and with it the words of 2 and 5: `METER-UNIT-FLIP-2810.md`, for 2.81. 4 and 6 are not decided.

| | What | What it changes |
|---|---|---|
| 1 | A unit that differs stops a meter only when it was there for three readings in a row. A meter that is stopped for its unit is an alert of the control page until a person acts. It starts again by itself when the unit is back and the number goes on from the last one | Electricity and water. Today the pause also ends the other alerts of the meter, so nothing on the list of alerts says that it needs a person |
| 2 | A lower level that is a thousandth of the last number, or a thousand times it, says so: "shows a thousandth of its number, check its unit" | The words on the bill and in the dialog. Not the counting |
| 3 | Nothing in the counting: a number that this meter can have as well is not known to be another meter's. The way is to replace the meter in the system | |
| 4 | A fall that takes the meter back to where it was before a rise of one reading is a false reading and not a new level: 4 kWh less here, and one sentence less | The counting. Needs the independent check again, so it is a row of its own |
| 5 | A jump after a time in which the number stood still says since when it stood. The sentence on the difference between the use and the readings names a calibration or a manual reading only when the meter has one in these days | The words |
| 6 | No meter is silent for a time in which the clock of the server jumped; the health page knows of the jump already | The alert |

The first is the one that matters: one bad answer of a gateway can leave a meter without readings until somebody looks at the list of the meters. A person can start it again
when the unit is back, and nothing is lost: started at 20:00, the bill of the day is 288 kWh (`test_a_person_starts_a_meter_again_after_its_unit_was_wrong_for_one_reading`).

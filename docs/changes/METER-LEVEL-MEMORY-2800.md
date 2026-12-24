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
numbers before the fall were the false ones. It now says by how much the meter fell, and both that it can mean: up to that much was counted too much if the number before it
was wrong, and otherwise part of what the meter measured is missing (a counter that began again in a silence, a phase that is not measured any more). Several of one kind on
one meter are one sentence, with how many and between which days.

**The sentences speak about the meter and not about the bill.** In a formula that takes a meter off, what was counted too much makes the bill lower. A line of such a meter
has `subtracted: true` (`EnergyOddReading`, from the sign of its coefficient on the bill), and the dialog adds "This meter is subtracted in the bill". The bill itself has the note
`meter_subtracted` beside the notes of that meter.

**A jump that waited when the counter began again** is told as not counted, also when the meter announces the restart itself. The first version of this row told it only when
the restart was not announced, and 2.79 told both. A restart that waited with its own first number is told as a restart, and that number is not told a second time.

**The last line but one changes a meaning**, and was approved before it was made. `test_energy_counter.py::test_jump_that_persists_is_accepted` had 490 kWh in one minute
on a limit of 10 kW counted, because the number stayed. No meter of 10 kW measures that. The test now has 2 kWh, which is still counted, and a new test beside it proves
that 490 kWh is not counted and is told. For the same reason the jump in `test_a_real_jump_is_counted_when_the_meter_goes_on` is thirty times the limit and not a
fifth of the counter.

**The alert** `limit` (`GET /energy/control/alerts`, and the counts of the control page): one for each meter, with the pace that was measured, the limit, and since when. It
stands until a person sets the limit, replaces the meter or corrects its transformer ratio (`METERS-RATIO-2790`), and comes back only when the meter proves more than the new
one, within a week. The pace of a meter whose ratio was corrected is on the scale of its limit, and not of its counter. It is on the screen only and has no message.
Water: `measured_lph` and `measured_at` of the meter; its flow alert (`burst`) is as it was.

**A reading that waits** is in the answer of the meter: `held` with its time and number.

## A false jump that somebody took off the bill, and a counter that comes back afterwards

The review of the whole release found it (24.12): the two corrections of a false jump met, and the bill came out low without a word. A meter of 10 kWh an hour shows the
numbers of another meter, a false jump of 100 kWh happens among them, and somebody takes the 100 off the draft (`BILL-JUMP-REMOVE-2800`). Two days later the meter is back at
its own level. Its own number says what it measured in between, so only what was not counted yet is added, and the jump is in that sum. The bill had 480 kWh, which is right,
less the 100: 380.

**Now a jump leaves a bill once.** What stays off is what the false numbers added beyond what the meter measured, and never more than that:

| The counter came back | What happens to what was taken off |
|---|---|
| In the days of the draft, and the false numbers added nothing too much | It is cancelled. The history of the bill says so, with the amount and without a name, because nobody did it |
| The same, and they added a part of it too much | That part stays off, and the history says how much |
| The same, and they added all of it or more (false numbers that lasted a little) | It stays as it is |
| After the end of a draft | The same; and a jump that is still in the bill is told as one that cannot be taken off (`offset`) |
| After the end of a bill that was issued | That bill stays as it is. The bill that has the return asks about what is missing (`taken_twice`), and a correction of the first one begins without it |

- `taken_twice` and `offset` are questions like a jump: above a hundredth of the bill a person has to answer, below it they are only told.
- What was taken off is not told as counted too much any more, in the dialog and on the paper: `overcounted` has only what nobody took off.
- The first bill of a new customer asks too, when the one before had the meter and took the jump off. Somebody who shares the meter and paid the jump is not asked.
- An ordinary false jump, outside of false numbers, is taken off exactly as before.
- An electricity bill says that a consumption differs from its readings "because of a calibration or a manual reading" only when there is one in its days, and not when
  some of these are of false numbers after which the counter was back at its level: then a reading of the bill, or what was counted between the two, is of these. When nobody knows the
  cause, none is given.
- One more statement runs on the main database, and only when a meter of the bill came back: the recorded statements of an ordinary bill are the same.
- The jumps of one day are one line. When only some of them happened among false numbers, what was taken off is divided between them by their size. Somebody who took off just a
  part of such a line may have meant one of them: the bill cannot tell.
- What was decided when the counter was back is kept with the removal, so it holds when the readings are deleted later.
- When the readings were deleted already nobody can see that a counter came back. The dialog says until which day it could not check.

`tests/test_bill_removed_and_back_2800.py`, electricity and water, with every number counted by hand.

On the test server, on `75265a36a` with this change: its 35 tests pass, and 29 of them fail without it (the other 6 are what has to stay as it was: an ordinary
removal, a bill before that took nothing off, a neighbour who shares the meter). With
it, no failure: the counter and this row 270 and 104, the four conditions 311 (2 skipped), 12 and 15, the meters 605 and 154, the bills 127, 89, 85, 88, 105, 96, 219, 40 and 230
(1 skipped), customers and turnovers 407, 153 and 86, the routes and the wire types 220, the tests that scan the source and the texts 2,072 (10 skipped, 3 expected failures), the 12
of the review, the two dialog specs in three sizes 78, the unit spec 20, the lint and the type checks of the source and of the tests.

The sentence about the cause, on the merge with `pilot/BILL-REVIEW-FIXES-2800` at `8db287876`: the file has 40 tests now, all pass, and 8 of them fail without the change, each because
the bill said the wrong cause. Also without a failure on `597014fef`: the counter and this row 270 and 104, the bills 127, 88, 94, 96, 105, 219, 230 (1 skipped), 76 (`test_bill_review_fixes_2800` with the ratio, the calibration and the opening
reading) and 12, customers and turnovers 407 and 155, the routes and the wire types 220, the tests that scan the source 2,072 (10 skipped, 3 expected failures), the 12 of the review.
Three water tests of `BILL-REVIEW-FIXES-2800` took a false jump of 3 m3, which is not counted since this row; they have the 1 m3 that the train gave them. **Not run:** the full gate.

**How long it takes with many meters**, on the test server while other work ran on it. The tree without this row (`a723eb3f0`) and the one with it looked in turn, one look each, so that a slow
moment met both; three fresh pairs of 600 looks at 300 meters, processor time. A reading is stored once in five minutes, the four looks between store nothing:

| 300 meters, five minutes | Before | After |
|---|---|---|
| Ordinary: the look that stores, and the four between | 36 and 28 ms, 65 in all | 49 and 30 ms, 78 in all (+21%) |
| All 300 show a thousand times too much | 53 ms in all | 249 ms in all |
| All 300 show zero | 41 ms in all | 106 ms in all |

The statements on the database are as many as before in the ordinary look; more than half of the added time is the copies of the state that every reading makes. A look that stores nothing takes 5 to 8% more. A bill of
40 meters did not get slower, computed (1.2 s before, 1.0 after) or in the check before the issue (133 and 124 ms; with false hours 220 and 155): these were not measured in turn, and the
same tree differed by up to 70% between two runs. The look that stores can be made cheaper; that is open.

## The eight meters that 2.79 counted right and the first version of this row did not

The independent check compares case by case since then, and not only totals. Each rule of the row was switched off alone to find the cause of each case:

| The cause | Cases | What changed |
|---|---|---|
| Three rising readings were taken for the pace of a load. On a register that has only just begun, a number a thousand times too big rises like one | 5: electricity `unit_up` 71 and 276, `gap_week+x1000_hour` 1516; water `x1000_hour` 134 and 184 | The first of the three and all that they add have to be believable as any jump |
| The time was counted from when the number last moved, also where only the last accepted reading says something | 2: water `x1000_hour` 52, electricity `zero_hour` 225 | Counted from the last accepted reading. A number that stood still may have jumped at any time since it last moved |
| The six hours that a jump to more than a hundred times the counter waits were counted to the reading that confirms it | 1: water `unit_up` 295 | Counted to the reading that jumped, as in 2.79 |

The pace that a meter proved, which was the first guess, was the cause of none. The second run found three more, of the first rule and of the way back to a level
from a number that was stuck. All eleven are `test_what_2_79_counted_right_is_counted_right`.

## The tests whose expected number changed

What 2.79 counts was measured with the code of `v2.79.0` (`274dab673`) on the same readings. "By hand" is beside each number in the test.

| Test | The readings | Really used | 2.79 | Now | Why |
|---|---|---|---|---|---|
| `test_meter_false_reading_2790`: `test_a_drop_of_an_hour_adds_nothing_to_the_bill` | 1 kWh each five minutes for a day; for an hour half the number | 288 kWh | 75,287 | 288, nothing told | The way back to the level of the meter adds what was measured since, 13 kWh, and not 75,001 |
| the same: `test_false_water_readings_that_go_on_add_nothing_to_the_bill` | 50 L an hour for 720 hours; two readings of half the number | 36.000 m³ | 545.950 | 36.000, nothing told | The same: 0.150 m³ and not 510.075 |
| `test_bill_jump_remove_2800`: `test_water_from_the_reading_to_the_bill` | 50 L an hour for 240 hours, limit 20 L an hour; 3 m³ too much at one reading | 12.000 m³ | 15.000 | 11.950, and 3.050 told as not counted | More than fifty times the limit (2.5 m³ in an hour). The hour of the jump, 0.050, is in what is not counted |
| | The test has 1 m³ now, which is below it | 12.000 m³ | 13.000 | 13.000 (12.000 after it is taken off) | The same in both. The test is about taking off a jump that was counted |
| the same: `test_what_is_taken_off_is_what_the_counter_counted_hour_by_hour`, the four cases without a gap: `[0-0]`, `[1-0]`, `[2-0]`, `[3-0]` | 25 Wh in a quarter of an hour, limit 10 kW; 1,000 kWh too much at one reading | the ordinary use | 1,000 kWh too much | not counted, 1,000.025 told | More than fifty times the limit (190 kWh in a quarter of an hour) |
| | The four cases have 150 kWh now | the ordinary use | 150 too much | 150 too much, and it can be taken off | The same in both |
| `test_bill_jump_hold_2800`: `test_water_waits_for_a_false_jump_also_when_the_limit_is_too_low` | As the water above, 3 m³ too much; 2 m³ now | 12.000 m³ | 15.000; with 2 m³ 14.000 | 11.950; with 2 m³ 14.000 | The same limit of 2.5 m³. With both the bill waits for a person. The 3 m³ are a test of their own: `test_a_jump_above_fifty_times_the_limit_is_not_counted_and_waits_all_the_same` |
| the same: `test_the_real_store_of_electricity_tells_a_false_jump_from_a_low_limit`, `5_000-5_000_000` | 5 kWh an hour for 240 hours, limit 10 kW; 5,000 kWh too much | 1,200 kWh | 6,200 | 1,195, and 5,005 told as not counted | More than fifty times the limit (752.5 kWh in an hour) |
| `test_bill_jump_hour_2800`: a jump in the quarter of an hour that a turnover cuts (four cases), and one just before the meter stopped | 1.2 kWh an hour, limit 100 kW; 300 kWh too much in one minute | the ordinary use | 300 too much, divided between the two bills | not counted, 300.02 told | More than fifty times the limit (127.5 kWh in a minute) |
| | The tests have 100 kWh now | the ordinary use | 100 too much, divided between the two bills | the same | The same in both |
| `test_bill_note_and_question_2800`: the note and the question of a water bill | 50 L an hour; two readings of half the number | 36.000 m³ | a jump of 510 m³, told | 36.000, nothing told | The way back is no jump any more. The test has 100 m³ too much at one reading now, counted and told in both |
| `test_energy_counter`: `test_jump_that_no_meter_can_have_measured_is_told_and_not_counted` | 490 kWh in a minute and then 5 Wh, limit 10 kW | unknown | 490.005 kWh | 0.005, and 490 told | More than fifty times the limit (15 kWh in a minute). `test_jump_that_persists_is_accepted` has 2 kWh now: 2.005 in both |
| `test_meter_false_reading_2790`: `test_a_real_jump_is_counted_when_the_meter_goes_on` | The meter rises in a minute by a fifth of its counter | unknown | 30,034 kWh; 181.700 m³ | 34; 1.700, and the jump told | The same. The test has thirty times the limit now: 84 kWh and 11.700 m³ in both |
| `test_meters_easy_connect_2780`: `test_five_minute_readings_are_counted_whole_and_never_called_a_fault` | 300 kW on a limit of 100 kW, a reading each five minutes for an hour | 300 kWh | 250 in the minutes 56 to 59, and 300 at minute 60 | 275, and 300 at minute 60 | A load above the limit is counted at once when its pace is proven. In 2.79 the reading of minute 55 waited for the next one |
| `test_meter_pace_2800`: `test_one_wrong_value_that_stays_is_found_with_its_amount`, the steady load, 0.9, 3, 12 and 50 times the limit | A month of one load, and one value that is a twentieth of the month too high: 36 hours of the load | the month | the month and 36 hours, told as a jump | the month, and the 36 hours told as not counted | More than fifty times what the load allows in a quarter of an hour (18.75 hours of it). The three other loads have 12 hours or less: counted and told, as in 2.79 |
| `test_meter_oracle_2790`: the loads above the limit | 3, 12 and 50 times the limit | all of it | up to 2.1 readings late | 0.1 | The same |
| the same: a restart under such a load | 2, 12 and 50 times the limit | all of it | up to 4.1 readings lost | 1.0 | Only what nobody saw is lost, from the last reading to the restart |
| the same: `KNOWN`, the invented meters whose total is wrong | A false number that goes on, two meters that changed places, two faults in one meter | known for each | 50 of electricity, 43 of water | 4 and 3 | What is left is as plausible as a true number (the list below) |

These say something else and count the same:

| Test | 2.79 | Now |
|---|---|---|
| `test_bill_readings_2800`: a counter that began again (two tests) | 10,400 Wh, at the reading that confirmed it | 10,300 at the reading that showed it, and 100 of ordinary use after it. 10,600 in all in both |
| the same: a jump, and one that waits | 900.1 kWh, counted | The test has 150.1 now, counted in both: 900.1 in a quarter of an hour is more than fifty times the limit of 10 kW (190) and is not counted |
| the same: a lower number that stayed | "Began again", 0 | Fell by 399,900 Wh. 300 in all in both |
| `test_meter_false_reading_2790`: another meter with a half and with a twentieth of the number; the file | A drop without an amount | Fell by 75,019, 142,519 and 75,109 kWh. 94 kWh in all in the first two in both |
| the same: a thousand times the number for an hour, water | 4.750 m³, nothing told | 4.750, and 849.750 told as not counted: a young meter can have measured that in the hour at fifty times its limit |
| `test_meter_level_memory_2800`: `test_a_drop_and_a_restart_are_told_on_the_bill_with_the_amount` | "Began again" twice, without an amount | Fell by 49,999 kWh; began again, 3 counted since |
| `test_meters_ratio_2780`: every answer is the one of 2.77 | | Three new fields of a meter, empty on this one |

## The migration

`0268_meter_measured_pace.sql`: `measured_kw`, `measured_at` on `energy_meters`; `measured_lph`, `measured_at` on `water_meters`. It is in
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
  not counted.
- Where false numbers added energy (`overcounted`) the amount is what they added in all, and the sentence says "up to". A bill that begins in the middle of such an hour says
  the whole of it, also what is in the days before (in the test of the review 9 kWh, or 0.45 m³, of which none was in that bill).
- A meter that is replaced while its last reading waits: the final reading that is typed is not counted when it is above the limit. The list of
  the typed readings of the meter says that no usage was added; the bill does not say how much. In one case
  of the check 1.2 m³ are missing this way. It stays for 2.81, a row of its own: `METER-REPLACE-REFUSED-READING-2800`.
- 640 healthy meters with a limit that is too low: none is counted above its use, none is counted less than in 2.79. In 24 of the 320 whose use is small more than 1% is
  missing and no alert says so, as in 2.79.
- An independent check of 320 other healthy meters, with a limit 1, 12, 20 and 50 times too low: none is counted above its use. More than 1% was missing without an alert in 82 of
  them in 2.79, and in none now. 16 are counted less than in 2.79: water meters that announce a restart, where 2.79 counted the whole number of the register as use (5,166 m³ for a
  use of 96 m³). They are right now.
- **For 2.81, only written here:** when the meter is back, what it measured during the false hours and was not counted yet is counted whole in the last interval, the one in which it
  came back. When a customer leaves and another one comes in the middle of the false hours, part of what the first one used passes to the bill of the second, and no note says so. A
  false jump of those hours is the same: it is in the bill of the first one, cannot be taken off there once the meter is back (`offset`), and the bill of the second one is lower by
  it. Both bills are right together, and the first one is told.
- **For 2.81, only written here:** what is counted from the readings outside of a bill does not know that a counter came back. The sum "until now" of a water account
  (`water_billing.account_status`) can be lower than what the meter measured, by what the bill before took off a false jump. The bill itself is right. The same is likely for a period of the
  history that is counted from the readings (`bill_removed.standing`, `of_issued`); it was read in the code and not measured.
- **For 2.81, from the review of the sentence about the cause:** a consumption that differs from its readings while there is no calibration, no manual reading and no counter that came back
  is not told at all any more. A wrong cause is worse than none, but then nothing points at the difference: a neutral sentence without a cause, or a word to the office, is still to be decided.
- **For 2.81, from the same review:** a bill that begins with a false number prints that number as its opening reading, beside the fixed sentence that the consumption is the end less the
  beginning. When nothing was counted too much, nothing on the paper explains it. The sum is right.
- A clock of the server that jumps far ahead and comes back stops the count until the clock has passed that time. A row of its own.
- The screens: the field of the limit on the card of a meter, with a suggestion, is `METER-LIMIT-FIELD-2800`. The button from the alert to it, the mark of a reading that
  waits, and the same for water are not written yet.

## What ran on the merged head

The review of the money read `f7c471a14` (`75265a36a` differs from it by this document only) and recommended it on two conditions: that the full gate and the story of the bills pass on the
merged tree. It then read `7e66d80f0`, the merge `95d745809` and `597014fef`, and approved them by reading; it ran nothing itself. The two conditions hold for the later heads too.

On `f7c471a14`, which holds `pilot/BILL-JUMP-ALL-2800` at `e15275afe` and `pilot/TRAIN-2800` at `d30c961aa`, on the test server, no failure:

| What | Files | Passed |
|---|---|---|
| Migration and upgrade, 0266, 0267 and 0268 in a row | `test_migrations*`, `test_schema*`, `test_migration_numbers*` with the bills of the residents, `test_backup*` | 58, 219, 40 |
| The counter and this row | `test_meter_level_memory_2800`, `test_energy_counter`, `test_meter_oracle_2790`, `test_energy_store`, `test_water_meters_s1` and their neighbours | 270, 104 |
| The four conditions of `METER-FALSE-READING-2790` | `test_meter_false_reading_2790` | 311 (2 skipped), 12, 15 |
| The other files of the meters | `test_meter_*`, `test_meters_*` | 605, 154 |
| Bills: doubts, jumps, hours, ledger, paper, corrections | `test_bill_*`, `test_energy_*`, `test_water_*` | 127, 89, 85, 88, 105, 96, 230 (1 skipped) |
| Customers and turnovers, payment details | `test_customer_*`, `test_turnover_*`, `test_pay_details_confirm_2800`, `test_bill_paper_how_to_pay_2800` | 407, 153, 86 |
| Routes, wire types, texts, tests that scan the source | | 220, 2,072 (10 skipped, 3 expected failures) |
| The two dialog specs in three sizes, type checks of the source and of the tests | `bill-same-days-2800`, `bill-jump-remove-2800` | 78, no error |

127, 89, 154 and 104 ran on `e27504c0c`. What came after it is one text of the log of a bill, the recorded statements, two test files and this document.

**The recorded statements of a bill** (`bill_ledger_b_sql_golden.json`) are the ones of `BILL-JUMP-ALL-2800`: this row adds no statement to them, and `test_bill_ledger_lifecycle_b` passes with that recording.

**Not run after the merge:** the full gate. The time with many meters is above.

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

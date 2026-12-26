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
| This row | 288 kWh | That wrong or old numbers came, that they were not counted, and that the bill is probably right |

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
wait longer: 24 hours at most. While they wait nothing is counted, and that is said (below). Four hours are
enough for a cable that was out for eight hours and old readings at twice the pace of the meter. The longer wait is for a cable that was out for days: one reading a minute, read each five minutes, needs 24
hours for five days. A counter that really fell can wait that long only if it also uses more than twice what it used before, and then it is through at the latest after half of that time.
A gateway that is cut off again goes on with the first time after the second.

Waiting loses nothing. What comes next decides:

| What comes next | What it is | The bill |
|---|---|---|
| A number below the old level that is not of such a time, or the end of the wait | A counter that fell | Counted from where it fell to, all that waited too, and told (`level_down`), as before this row. When it fell more than once meanwhile, each part is counted |
| The old level or above, in line with the numbers that waited, which rose like the meter | A counter that fell and climbed back by itself | The same |
| The old level or above, after numbers that rose from the start of that time faster than the meter did, and it is where the meter would be by now (at least three quarters of its use in that time were added while they waited) or came in one step; or numbers that rose faster than its limit allows | Sent once more | Counted on from the old level. The bill waits where it waited in 2.81, and the question says that it is probably right (below) |
| The old level or above, and it can be either | Not known | Counted on from the old level, and what is missing if it fell is told with its amount, on the bill and before it is issued, when all such doubts of the meter in this bill together are more than a hundredth of what it used in it; otherwise as of numbers that were sent once more |

A meter that was replaced, a counter that began again, a rebase and a return to an older level all end what was known about the time before them.

## While they wait

- **Water: a leak is not looked for, and that is told.** Old numbers tell of the past, so no flow of now can be read from them. The first check of the alerts (each quarter of an hour) that finds a
  meter with old numbers waiting opens a warning, "The meter is sending old readings, and leaks are not checked right now", and the first one after the wait closes it. It is a row of
  the alert "a meter that does not report", with its recipients, and does not wait for the 120 minutes of that rule. A wait that ends between two checks is not told. When
  nothing comes any more for the 120 minutes of that rule, the warning gives way to the ordinary one of a meter that does not report.
- **The card of the meter**, electricity and water, says that the use waits to be checked and until when at the latest (`held.until` of `GET .../meters` and `.../meters/{id}`, null for a single number
  that waits for the next one). The meter counts as reporting meanwhile.

**How long a time without readings stays open.** For as long as it was, a day at most. When the gateway is cut off again before that, it can go on with the first time after the second one, so the
first stays open with it. On a meter that is read once an hour every hour is a time without readings, and each kept the one before it open: a number from weeks ago waited as an old report, and 1.38 hours
of real use were not counted (found by the review of the trial merge). So a time of four hours or less stays open for a day after its own end at the latest. A longer one is a gateway that was really cut
off, and has no such limit: with it, a gateway that was cut off for a day, was back for three hours, and was cut off again for 20 or 30 hours sent the rest of the first day afterwards, and 26 and 34
hours of use were counted that never were (found by the second review; not in these cases now, two others are below). A meter that is read once an hour and really falls to a number of the last day still waits for
some hours, and all that it used after the fall is counted in the end.

No migration and no new setting. The new bit `F_OLD` (32768) is written on the readings that waited. An older release that reads them takes them for noise, which they are to it.

## False numbers that are on two bills

Old readings that are sent so slowly that they are taken for a fall in the end, and then the live number again, are counted twice and told: "up to {amount} more than it measured were counted". It was
told where the counter was back at its level, so a bill that ended a short time before that said nothing, and an automatic one was sent. An example, 12 kW, cut off for two days, back for three hours, cut
off again for an hour and a half, and then one old reading each two minutes: a bill of four days that ended 79 minutes before the counter was back had 1,518 kWh in place of 1,152, and only the one
after it was asked, with 26 kWh too much. In 2.80 and 2.81 the first of the two says that the counter fell, because the fall was believed at once.

- **Every bill that has a part of it asks**, with the amount of its own part: what was counted in the bill beyond what the counter shows for the whole time, spread evenly, less what this bill took
  off already. Above 1 kWh or 100 litres such a bill waits for a person, as one with a fall does; less than that is judged by the hundredth of the bill, as every other doubt, and by the whole amount once the counter was back after the end; 2.81 did so only when the first reading after the end was the one that was back. A bill that ended before the first false number has no part.
  When another bill took off all that was too much, a bill that has a part of the false numbers still says its own part, with nothing to take off: it was taken off the other bill, not this one.
  The bill in which the counter was back is asked with the whole amount, as before, so the two amounts are not to be added up (its own part of it: left for 2.83). The printed bill does not have
  the part of the first one: it is said in the dialog before the bill is issued.
- **A bill that begins while a counter that fell is still climbing.** When it reached the number it fell from within a week, more than twice as fast as the meter was in the week before, and the fall was not more than what it
  counted in that week (old readings are numbers of that week), the bill that has the fall asked, and the next one said nothing (water, 20 litres an hour: 1.33 m3 too much in a bill of three days with 1.44). It is asked now, and it waits when this is more than a
  hundredth of the bill.

Nothing is counted in another way: only `odd_steps`, which nothing but the bills reads. The alerts of water and the search for leaks do not use it.

## What waited in 2.81 waits

The rule of 2.81.0, when an automatic bill waits for a person, stays as it is. This row only adds to it, and never takes away: money that is missing without a word is worse than a question that was
asked until now too. The numbers that are taken for old ones are a judgement, and it can be wrong.

- **Lower numbers that were taken for old ones** (`old_numbers`). In 2.81 the bill said that the counter fell, and waited; or, when the counter was back in the
  same bill, how much was counted twice, and it waited when that was more than a hundredth of the bill. The sum is right now, and the bill waits in the same cases, with
  another question: "On {day} the meter {meter} showed wrong or old numbers. They were not counted in this bill, and it is probably right. Compare it with the number on
  the meter before you approve it." So does a bill that ends among them. All the falls of one such time count together, and so does a lower number within a week after it
  that brings the counter back once more. They are one line for each meter and day; a second one when there is a doubt about the same day too.
- **What 2.81.0 would have said is asked for, not guessed.** Three times a kind of old numbers was found for which the rules above said less than 2.81.0: numbers that fell twice among old ones, old ones
  that ended where the meter rested, and a bill that began minutes after a fall. So the rules above only find the words. Whenever numbers of a meter were taken for old ones since
  two weeks before the bill or until a week after it, the same readings go through the counter once more without the memory of times without readings, which is the counter of 2.81.0, and through the
  rules of the bill as 2.81.0 had them (`EnergyStore.as_2810`, `bill_readings.read`). If that waits, the bill waits, with the question about old numbers. In what was
  measured (the table and the tests below) no bill that waited then is sent now. The readings are gone through in memory; nothing is written.
  A meter that this version asks about already gets no second line, but for one question: a limit that is too low. A person answers that one in one bill, and the next ones only tell it
  (`before_issue`). So it stays a line of its own, with the higher pace of the two, and what 2.81.0 says besides is asked beside it. The first version of this did not ask 2.81.0 then, and an
  automatic bill with such a meter was issued (found by the review).
  A jump that somebody took off a bill is no answer to 2.81.0 either, when for it the counter was back at its level at that same moment: it had nothing to take off there (found by the review: 14
  of 564 jumps of invented meters, of which one had no other question). And the bill it is asked about is the one of this version. Of a meter that is subtracted, 2.81.0 had taken off what it
  counted too much as well, so that is left out of the bill twice before a hundredth of it is taken. A jump that both versions counted is left out twice too, which only asks more.
- **A meter of which no number was taken for an old one** does not go that way: every rule of the counter that is new begins with such a number, so its marks are those of 2.81.0, and the rules of the
  bill that are new only add. The first is a test (`Never` in the file below), and the second is measured with the same meters.
  40 of them, 7,944 bills: none that waited in 2.81.0 goes, and 158 more wait (79 bills, each looked at alone and beside others). All 158 are the question about false numbers that are on two bills, above:
  of 42 the sum is wrong by more than a hundredth; of the other 116 it is right, and the false numbers began or ended within minutes of the first or the last moment of the bill. The bills of the test are
  cut at such moments on purpose. Asking less there is left for 2.83.
- **Not known to it:** the limit of the meter at that time, when it was changed since. The present one is used. That the clock of the server went back at a
  reading which was not held here. And a restart that the source announces is taken as it was judged now: the last accepted reading can be older here than it was in 2.81.0. The last two are rare.
- **A bill that begins among them** was not asked about in 2.81. It is told, and stops nothing.
- **Rises beside a fall** (`climbed`, which holds an automatic bill by its setting) are looked for as if the old numbers were a fall, as in 2.81. When the rise is of the
  old numbers themselves nothing of it was counted: the automatic bill still waits, and what is said is the sentence above, without an amount.
- **False numbers of which nothing is in the bill**, because it ended before them and the counter was back at the first reading after the end: the same question, when the whole amount is more than a
  hundredth of the bill.
- **Everything else that is known only after the end of the bill**, a jump or a reading that waits, is judged as any other.

`tests/test_stops_as_2810_2820.py` holds what 2.81.0 said of the bills of invented meters, frozen, and asks that each bill that waited then waits now: 30 meters with one or two things that go wrong,
of 99 that were measured, 8 that were silent and then sent lower numbers that fell more than once, of 241, 4 that use nothing for hours, of 60, and 4 that were
never silent, of 40.

## Each meter for itself

A bill of several meters is judged by a hundredth of all of it, so a small meter with false numbers can be told of and sent. In 2.81 the same bill said that the counter fell, and waited. So a meter
that showed false numbers, or may have begun again, also waits when what it may have counted wrong is more than a hundredth of its own use and more than 1 kWh or 100 litres, with its jumps.
A meter that only jumped is judged by the whole bill, as before: most jumps are real.

## What is still open

- **A false jump that the next reading confirmed** is a jump like any other until the counter falls. When that is after the end of the bill, it is judged by its pace and by the whole bill, as in 2.81.
  Left for 2.83.
- **Fewer questions about old numbers.** Most of those bills are right. Which of them need not wait is left for 2.83, after a measurement.

- **Two times without readings, and the second is short.** A day and then two hours, and two days and then forty minutes, can still count 26 and 22.6 kWh twice (a meter of 12 kW), as in 2.81. The bill
  is asked.
- **A bill that ends among such numbers and is made before the counter is back** is asked only when it is made again. An automatic bill is made six hours after its period, or later when the settings say so.
- **A replay that is as slow as the meter was, or slower,** can be counted twice and is told, as in 2.80: it cannot be told apart from a counter that fell. So is one that begins later, or
  goes on for longer, than the time without readings lasted.
- **A counter that fell to the start of that time and climbed fast** sends the same numbers as a replay. What tells them apart is where the meter is afterwards: it lost the time in which it
  climbed. When the use changed at that moment, this says the wrong thing. If the meter used less, a replay that is counted right is a doubt, and is told only in a bill in which the doubts matter. If it
  used much more, a fall can be taken for a replay, and the question says that the bill is probably right. In the experiment below there are two such falls that 2.81 counts right: 25.2 kWh
  (the meter then used eleven times what it used before) and 2.6 kWh.
  A second sign was tried and left out: the pace after the return, over as long a time as the climb. On the same 1,000 meters the silent falls went from 17 to 16, and the bills of replays with a
  question from 132 to 162. Left for 2.83.
- **A counter that fell to a number of the last day, and shows a false jump within minutes of that.** The fall still waits then, so the jump is measured from the high number of before. Up to 0.75 hours
  of use can be missing, or a jump that stays for three readings is counted (in the experiment of the review, 416 cases of a meter that is read once an hour in each medium: 27 of 320 falls in
  electricity and 22 in water are further from the truth than in 2.81, 21 and 30 are closer). The bill asks about it in both cases.
- **A leak in the night of a replay.** The rule of the night needs eight measured quarters of an hour. When the old numbers end at 03:00, seven are left until 05:00, and a leak of that night is not
  told as one; the warning above is what was told. The average over the wait could say more, and is left for 2.83.
- **A meter that was replaced while nothing was read, and the gateway then sends the old numbers of the one that was taken out:** they are far above the new one and look like a jump.
  As in 2.81 all but two of them are counted, and exactly that amount is told.
- **A sensor that went on showing its last number, and old readings after that.** Readings did come, so there is no time without readings here and the rule does not look for a replay. When the limit of the
  meter is far above its use, the old readings are counted twice and told, as in 2.81: a meter of 10 kW that stood still for 72 hours and then sent them one a minute has 1,987.5 kWh in place of 1,270 with
  a limit of 4,000 kW, and is right with a limit of 100 kW. Beginning the time at the first reading of the number that stood still would also take in an empty flat, so it has to be tried on the 1,000
  meters first. Left for 2.83.
- **Old readings from before the time without readings.** When the first one that is sent is lower than the last reading before the cable was out, the rule does not hold, and it is counted as in 2.80.
- **The sentence of the doubtful case** is the one that exists: "If it began again then, {amount} were not counted". The amount is right; "began again" is not exactly what happened.
- **The hundredth of the whole bill**, above which an automatic bill waits for a person, is not changed. A jump of one meter among many can be told and still not stop it.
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

The review of the money rules is required before the merge. What 2.81.0 (`v2.81.0`) said of the bills of invented meters, against this version, 26.12, on the PC:

| Invented meters | Bills | Waited in 2.81.0 and do not now | Wait now and did not |
|---|---|---|---|
| 241 that were silent and then fell more than once | 16,026 | 0 (122 before) | 1,014 |
| 99 with one or two things that go wrong | 9,262 | 0 | 194 |
| 60 that use nothing for hours | 4,150 | 0 (22 before) | 436 |
| 40 that were never silent | 7,944 | 0 | 158 |

These are the questions of the computation. The decision of the automatic run comes after them, with what a person approved before, and is measured apart: `tests/test_auto_as_2810_2820.py`, invented
meters through the application to the automatic run of October, each in a bill with a meter whose limit is far too low, or with such a limit itself, approved in the bill of September.
Of the other answers of a person, a jump that was taken off, one meter is in it, and not the invented ones: this is a limit of the measurement. Of
70 such bills 2.81.0 held 17; these are frozen in the test, and each has to wait. In 26 of the 70 the bill was not drawn but chosen, where one of the meter had stopped 2.81.0 in the other file.

26.12, on the PC, no test skipped. `tests/test_auto_as_2810_2820.py`: 5 passed. `tests/test_stops_as_2810_2820.py`: 61 passed. `tests/test_meter_replay_2820.py`: all passed but one, the
hundred meters that are cut off for an hour every day. It expected all 100 bills to wait, and the 15 of the smallest meters were issued. The same meters 0 to 21 on v2.81.0: the same 15 were
issued with the same amounts, and the other 7 waited. The expectation was wrong and says now which bills wait: passed at 10:06, by itself (the whole file was not run again). It took eleven minutes, so it
has only the 22 meters now, which were tried on both versions; in that form it passed on the test server (69a9de1f71). Each of the three holes was red before it was closed: the test through
the application on 9199ce53d4, the approved limit on 0b92738ae9, the jump that was taken off on 3ba0891155.

17 bills are fewer than the 40 that were wanted: of the 70, only these can show a bill that waited then and goes now.

What it costs, in CPU time, only what one bill asks of one meter for a month, medians on a busy PC: an ordinary meter 31 ms in 2.81.0 and 55 to 70 ms; one that sends old readings every night 0.13 to
0.16 s and 0.74 to 0.89 s; one that is read each minute, with old numbers once and a jump, 1.0 to 1.1 s and 5.1 to 5.8 s. Making it shorter is left for 2.83.

From end to end, on the test server (16 cores, load about 2), v2.81.0 and then 69a9de1f71, which has the other rows of the bills as well. 100 meters and their bills for October: 88 ordinary, 8 that sent the
old readings of a three-hour break once, 3 that do it every night, and 1 that is read each minute, with old numbers once and a jump. One run of each version.

| | v2.81.0 | 69a9de1f71 |
|---|---|---|
| A draft of an ordinary meter, five meters | 20 to 31 ms | 22 to 30 ms |
| A draft, old readings once / every night / each minute | 40 / 47 / 423 ms | 164 / 212 / 811 ms |
| What is asked before issuing, median: ordinary / once / every night / each minute | 9 to 12 / 27 / 31 / 199 ms | 10 to 15 / 156 / 185 / 977 ms |
| The 100 automatic bills, median of three | 3.5 s | 6.1 s (1.74 times) |
| Bills issued by that, of 100 | 99 | 88 |
| Another request while the worst bill is read, median / longest: read; write | 8 / 244 ms; 4 / 71 ms | 4 / 387 ms; 3 / 219 ms |

All the other requests were answered. The 11 bills more that wait are as many as the meters that sent old readings and are not read each minute; which bills they were was not written down. More than one bill of the worst kind at once, and a
slower computer as at a customer site, were not measured.

The drafts that wait for a reading are read again every five minutes (`before_issue.settle`), and that would have paid for the answer of 2.81.0 each time, for days. A draft whose history says
that it waits for a reading, and that has a reading which this version asks about by itself, waits whatever 2.81.0 says: there it is not asked. It is asked as before when that question is gone,
when there is only a jump or a limit, and by whoever computes, opens or issues the bill. Until then the history of the draft may still name a limit that was corrected meanwhile; the list shows the
reading first, as before.

One pass over 20 drafts that wait, on f47f72844c and on v2.81.0 in turns, on a busy PC, CPU time, the median of four passes each: 8.55 s and 8.1 s, 1.05 times. Ten meters are read each five minutes
and send old readings every night, six did it once, four are read each minute. This version asks about all of them by itself, so none was computed as in 2.81.0. A draft that only 2.81.0 stops still is; on
9199ce53d4, which did not ask 2.81.0 yet, those were 94 of 3,616. What such a draft adds to a pass was not measured.

`test_a_draft_that_waits_for_this_version_is_not_computed_as_2810_again`: red before (three computations in three passes), passed after.
`test_a_draft_goes_on_waiting_for_2810_when_the_question_of_this_version_is_gone`: it failed before, but the run was cut off before it said why; after the change it was not run to the end on the PC; the server is below.

On the test server, 69a9de1f71: `test_meter_replay_2820.py`, `test_meters_dirty_data_2820.py` and `test_meter_replay_alerts_2820.py`: 298 passed. The files of the stops as in 2.81.0, of the catch-up and of
the bills beside them: 398 passed, 3 failed. The three are two tests: the one above expected another refusal (the new reading changed the amount, so the draft is shown again first), and
`test_who_entered_took_it_off_first` did not know the line of the part. The product was not changed for them; corrected in 82faa1162d, that test and
the whole file of the other one: 22 passed there.

NOT_RUN: the other tests of bills and meters, and the two screen tests since they were corrected (`meter-waits-2820.spec.ts`, `unit-bill-same-days-2800.spec.ts`). The table was measured on 0b92738ae9.

## Proposed rows for 2.83

- **METER-REPLAY-FASTER-2830:** what 2.81.0 would have said goes through every reading from two weeks before the bill to a week after it. Only the readings from a week before the first old
  number need that, until the two counters remember the same again. Accepted when the bill of a meter that is read each minute takes at most twice what it took in 2.81.0, and every bill of the
  frozen files says the same.
- **METER-REPLAY-NEIGHBOUR-2830:** a jump that was taken off the bill of another account on the same meter still lowers what 2.81.0 is asked about, when for it the counter was back at that
  moment. Found by reading; no meter was found that shows it.

## Register rows

`management/tasks.json`:

```json
{"id": "METER-REPLAY-2820", "title": "Old readings that a gateway sends once more after it was cut off are not counted again", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-LEVEL-MEMORY-2800"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/water/meters"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["The time without readings is counted once, for electricity and for water, up to the bill", "A counter that fell, began again or was replaced is counted as before",
  "What may be missing in a doubtful case is told with its amount before the bill is issued", "While old readings wait, the card of the meter says until when, and an alert says that leaks of a water meter are not checked"],
 "requirement_ids": ["R-METER-REPLAY-2820-1"], "test_ids": ["AT-METER-REPLAY-2820-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P1",
 "deliverables": ["smplwise_vms/backend/smplwise/services/energy_counter.py", "smplwise_vms/backend/smplwise/services/energy_store.py", "smplwise_vms/backend/smplwise/services/water_runtime.py", "docs/changes/METER-REPLAY-2820.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-REPLAY-2820-1", "requirement_ids": ["R-METER-REPLAY-2820-1"], "task_ids": ["METER-REPLAY-2820"],
 "title": "Old readings that are sent once more, and counters that really fell, up to the bill", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meter_replay_2820.py tests/test_meter_replay_alerts_2820.py tests/test_stops_as_2810_2820.py tests/test_auto_as_2810_2820.py"], "expected": "All tests pass", "status": "NOT_RUN",
 "notes": "The branch run is in the report of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

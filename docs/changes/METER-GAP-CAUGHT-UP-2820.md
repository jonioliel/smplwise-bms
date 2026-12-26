# METER-GAP-CAUGHT-UP-2820 - a meter that was silent for days and came back with everything it measured

Row `METER-GAP-CAUGHT-UP-2820`, version 2.82. Branch `pilot/METER-GAP-CAUGHT-UP-2820` on `pilot/TRIAL-2810` (`54af9da876`). No migration. **No amount of a bill changes.**

The owner, 2026-12-24, about a month in which a meter was not read for some days: "this can happen, and then there will be a completion, and another day will hold the energy of the missing
time". So such a month is whole and is not called partial.

## 1. What happened before this row

Measured on the code of 2.81 (`3eb50b4b86`), electricity and water. One hour of use is 10 kWh or 50 L, so a day is 240 kWh or 1.2 m3. The bill is of October 1st to 10th, the hours 0 to 240.

There are two cases, and which of them it is depends on what the sensor did while the meter was not read.

**A. Nothing was reported.** The energy does not land on one day. The store divides what the counter added evenly over the time of the gap, so every day of the gap gets its share, also backwards. There is no high
day, and there was nothing on the screen that says the split is computed.

| What happened | The days | The bill |
| --- | --- | --- |
| Silent in the hours 100 to 172, back with everything | every day 240 kWh, covered whole | 2,400.00 kWh / 12.000 m3, no note, waits for nothing |
| The same, and nine tenths of the limit of the meter were used in the gap | 2,040 / 2,400 / 2,400 / 600 kWh | 8,880.00 kWh / 22.800 m3, no jump, waits for nothing |
| The same, and the counter rose by twice what the limit allows | | 16,800.00 kWh / 84.000 m3, **waits for a person** and asks about a jump of 15,130.00 kWh / 75.650 m3 |
| Silent from hour 200, the bill is made while it is silent | the 9th is a third, the 10th is empty | 2,000.00 kWh / 10.000 m3 with the note "not reporting" and the time of the last report. It does not wait |
| The same meter is back at hour 300, the next bill | every day 240 kWh | 2,800.00 kWh / 14.000 m3 with the note "carried in". 2,000 + 2,800 are the 4,800 of both: nothing is lost and nothing is counted twice |
| Silent from 200 to 300, both bills are made afterwards | every day 240 kWh | 2,400.00 and 2,400.00. The electricity bills say that the split is by time; **the water bills do not** |
| Silent, and the counter began again from 0 | 40 / 0 / 0 / 200 kWh | 1,680.00 kWh / 8.400 m3, waits for a person (reset) |
| Silent, and the counter came back lower | the days between are empty | 1,680.00 kWh / 8.400 m3, waits for a person (lower level) |

**B. The sensor went on showing its last number.** The same reading is stored every quarter of an hour, so nothing is silent. When the number moves again, all of it is in the last quarter of an hour.
Measured on this branch, whose bills are those of 2.81: the number of hour 100 was shown until hour 172, a reading every quarter of an hour.

| Limit of the meter | The days (5th to 8th) | The bill |
| --- | --- | --- |
| 100 kW, or that of the water meter | 40 / 0 / 0 / 920 kWh, all covered whole | 2,400.00 kWh / 12.000 m3, the right sum. Note "jump counted". **It waits for a person**, asks about a jump of 720.00 kWh / 3.600 m3 and proposes to take off 718.25 kWh / 3.591 m3 |
| 40 times that | the same | electricity: 2,400.00 kWh, no note, waits for nothing. Water: as in the line above |

**Does a catch-up stop a bill?** In case B yes, unless the limit is high (see part 5). In case A only when the counter rose by more than 1.5 times what the limit of the meter allows for the whole time of the gap. That is the rule of every jump and was not changed.

**A false alert was possible in three places:**

- Water, "unusual use": today against the same weekday. A meter that comes back on a quiet day brings a share of the working days, and the day looked far above an ordinary Saturday.
- Water, "burst", in case B: 6 m3 that a sensor brings at once are 24 m3 an hour for a quarter of an hour, above the 20 m3 an hour of the rule. That is an alarm, not a warning.
- The report of the use at night (electricity): the nights inside the gap got an even share of the days.

The night rule of the water leaks already read measured quarter hours only.

## 2. What is done

No amount and no day was changed. Both cases are explained where the days are shown.

- **The days say it.** The consumption chart of a meter, electricity and water, has a line under it, and in the view of the days the bars say it beside their value:
  - A: "The meter did not report from 05.10.2026 to 08.10.2026. When it was back, the whole consumption of these days was added, split between them by time." The bars: "split by time". A day of
    which less than a tenth lies in the gap has no such words.
  - B: "The number of the meter did not change from 05.10.2026 to 08.10.2026. When it was updated, the whole consumption of these days was added on 08.10.2026." The bar of that day: "includes the
    days before it".
  - With more than one gap the last is named and the others are counted.
- **A meter that is still silent** says first: "The meter has not reported since .... What it measures from then on is added when it is back, so the sum is not final yet." The gaps before it follow.
- **How B is told from an empty building.** Until the number moves it cannot be: a sensor that stands still and a place without use send the same readings. Then it can. It is told when a day or more
  of quarter hours without use ends in a step (at most three quarter hours) that is far above the ordinary quarter hour of this meter (more than five times), and that is no more than 1.5 times what the
  meter uses in so many ordinary days. The ordinary quarter hour and the ordinary day are the third highest of the 14 days before, as in the rule of the jumps (`meter_pace`). The days are what decides:
  a home of 8 kWh a day has a boiler that alone would explain 290 kWh in three days at its pace, and such a number is not called its consumption (found by the review of 2026-12-25). In doubt nothing is
  told, and the amount is a jump that nothing explains.
- `GET /energy/meters/{id}/series` and `GET /infra/water/meters/{id}/series` take `gaps=true`. Then the answer has `gaps` (the first and the last local day of each gap, and for B the day that has it
  all), and a day has `gap`: `split` or `added`. Without it nothing is looked for: the chart of a customer, the sums and the night rule do not ask. A gap after which nobody knows what was used (a
  lower number, another meter) is not in it: its days are not covered, and say so.
- **What it costs.** The quarter hours of the range and of 45 days before it, and readings only around days that were divided for hours. The first version read all the readings of the range in every
  request; the review measured 6.5 seconds for 525,600 of them.
- **With METER-REPLAY-2820.** A reading that waits (`F_GLITCH`) or was ignored (`F_NOISE`) does not end a gap, as in the division of the store. That covers the rows of METER-REPLAY without naming its
  flag. Some old numbers in the middle of a silence, before any live one, are a counter that fell by both rows: the days before them are not covered then, and the bill tells of the fall.
- **"Unusual use" of water** on the day a meter came back: it is told when what was measured since then is unusual by itself, or when all the days of the gap together are above the factor of all their
  ordinary days. When one of these days has nothing to be compared with, the rule is as it was. A day without such a gap is judged as before.
- **"Burst" of water** reads the flow without the step that caught up: the one rise, from a reading to the next, with which a number that stood still for a day or more moved again, and only
  when it fits the ordinary use of these days. What runs beside it stays. A pipe that bursts in a place that stood empty for a day or more is therefore told
  one turn of the number later than before this row: a minute for a sensor that turns each minute, an hour for one that turns each hour. Near the limit it can be a quarter of an hour more: 24,000 litres an
  hour on a sensor that turns every five minutes leave 16,000 in the first quarter, below the 20,000 of the rule. With less than three days known before the standstill nothing is taken out and the alarm is as before.
  **A limit that is known:** a sensor that brings one rise that fits those days and then stands still again looks the same as a completion, also when it was a burst that broke the sensor. No burst is told then. The
  number that does not move is stored again every quarter of an hour, so waiting for "the next reading" would not tell the two apart, and an alarm on a number that stands still would come after every
  ordinary completion. When the sensor becomes unavailable, "not reporting" says so. A step that does not fit alarms as before.
- **The report of the nights** leaves out the quarter hours of such a gap, so a night inside it is "not known", as a night without readings is.

A gap is told from 24 hours, the length from which an electricity bill tells of it (`energy_consumption.LONG_GAP`).

## 3. Bills

Nothing was changed, by the instruction "only the rule that is there". The tests of this row pin the first, the fourth and the fifth line of the table of case A, and the first line of case B.

## 4. Known limits

- A gap of case A is found in the kept readings (`energy.raw_retention_days`, 90 days as it comes). An older one has no line.
- Case B has no line when the meter is younger than three days of use, when the gap began more than 31 days before the range that is shown, or when the use in it was more than 1.5 times that of
  ordinary days. The last is a jump that nothing explains. The same of a meter that works less than about an hour a day and stood still for a day only: its step is not far above its quarter hours.
- In case B the days before the return show 0 with nothing beside them; the line under the chart says whose they are.
- A gap of less than 24 hours has no line and is left in the report of the nights, although its split is by time too.
- The page of the consumption of all the water meters, the chart in the card of a customer and the page of a virtual meter have no line. Their sums are whole after a catch-up.
- A virtual meter says "8 of 8" for a month with days that nobody can know (a meter that was replaced without its last reading), beside a marked day. By the decision above a hole in the middle does not
  make a month partial, so this stays.

## 5. Decided

By the lead, 2026-12-25: the calculation is not changed, and the explanation is shown in both cases. Case B is what the owner described.

**A bill with a completion of case B waits for a person, and the screen proposes to take off energy that was used.** Reported to the lead, who decided (2026-12-25): it goes on waiting, but the
screen says that it is a completion and proposes nothing. That is a row of its own, `METER-CATCH-UP-HOLD-2820`. Whether such a bill may be issued without waiting is asked of the owner.

Open: **A water bill whose end is inside a gap does not say that the split is by time; an electricity bill does.** a. Say it on water too. b. Leave it. Recommended: a, as a row of its own.

## 6. Tests

| File | What |
| --- | --- |
| `tests/test_meter_gap_caught_up_2820.py` | the days and `gaps` of both media in both cases, a home whose use is not even, with a completion and with wrong numbers, an empty place, old numbers that are ignored, what is read and when, the bills as they were, unusual use of water, the report of the nights |
| `tests/meter-gap-note-2820.spec.ts` | the line and the bars of both cases, three sizes, Hebrew and English, electricity and water; the page of a meter in meter control, four sizes, also of a silent meter with two gaps before |

## 7. What ran

State of 2026-12-25, 09:00. The runs on the test server wait for the release of 2.81.

| Check | At | Result |
| --- | --- | --- |
| The numbers of case B: a measurement that is not kept in the repository (PC, 25.12 03:15) | `2a9ed5f410` | ran to its end, 4 passed; the table is its output |
| The numbers of case A: a measurement that is not kept in the repository, on the code before this row (PC) | `3eb50b4b86` | ran to its end; the table is its output |
| `test_meter_gap_caught_up_2820`, 24 of its 46 tests, on the tree with 2.82 (PC, 25.12 08:21) | `42b5cefd94` | cut off at ten minutes: 17 passed, **6 failed**, 1 without a result. By their place and by a script on the store: a test with four old numbers, which are a fall; a range that ended days before the number moved (**a fault of the product, corrected**); a check that also read the days before the range; and the burst alarm (**a fault of the product, corrected**) |
| The two corrections, by a script on the store alone (PC) | `c427ea5d7b` | the completion gives no flow, the wrong number and the real burst stay as they were |
| `test_meter_gap_caught_up_2820` after the corrections, and on the code before this row | | NOT_RUN |
| The generated types (`scripts/gen_wire_types.py`) | `2a9ed5f410` | written by the script; `--check` NOT_RUN |
| The water alerts, the report of the nights, the store, the meters, the virtual meters and the scans of the sources | | NOT_RUN |
| `meter-gap-note-2820` on both codes, and `meter-card-other-meter-2800` | | NOT_RUN |
| Types of the product and of the tests, ESLint, the unit tests of the screens | | NOT_RUN |
| The pictures of the line under the chart, and the baseline images | | NOT_RUN |

## 8. Release notes

- **עברית:** מונה שלא נקרא כמה ימים וחזר: מתחת לגרף הצריכה כתוב באילו ימים זה היה, והאם הצריכה שלהם חולקה ביניהם לפי הזמן או נכנסה כולה ליום שבו המונה חזר. כל עוד המונה לא חזר, כתוב שהסכום עוד לא
  סופי. השלמה כזאת לא מפעילה עוד התראה על צריכת מים חריגה או על פיצוץ, ולא נחשבת צריכת לילה חריגה.
- **English:** A meter that was not read for some days and came back: a line under the consumption chart says which days these were, and whether their consumption was split between them by time or
  added to the day on which the meter came back. While the meter is still silent, it says that the sum is not final yet. Such a completion no longer raises the alerts about unusual water use and about a burst, and no
  longer counts as unusual use at night.

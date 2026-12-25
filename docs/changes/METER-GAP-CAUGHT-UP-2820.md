# METER-GAP-CAUGHT-UP-2820 - a meter that was silent for days and came back with everything it measured

Row `METER-GAP-CAUGHT-UP-2820`, version 2.82. Branch `pilot/METER-GAP-CAUGHT-UP-2820` on `pilot/TRIAL-2810` (`54af9da876`). No migration. **No amount of a bill changes.**

The owner, 2026-12-24, about a month in which a meter was not read for some days: "this can happen, and then there will be a completion, and another day will hold the energy of the missing
time". So such a month is whole and is not called partial.

## 1. What happened before this row

Measured on the code of 2.81 (`3eb50b4b86`), electricity and water. One hour of use is 10 kWh or 50 L, so a day is 240 kWh or 1.2 m3. The bill is of October 1st to 10th, the hours 0 to 240.

**The energy of the gap does not land on one day.** The store divides what the counter added evenly over the time of the gap, so every day of the gap gets its share, also backwards. There is no high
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

**Does a catch-up stop a bill?** Only when the counter rose by more than 1.5 times what the limit of the meter allows for the whole time of the gap. That is the rule of every jump and was not changed.

**A false alert was possible in two places:**

- Water, "unusual use": today against the same weekday. A meter that comes back on a quiet day brings a share of the working days, and the day looked far above an ordinary Saturday.
- The report of the use at night (electricity): the nights inside the gap got an even share of the days.

The night rule of the water leaks already read measured quarter hours only.

## 2. What is done

- **The days say it.** The consumption chart of a meter, electricity and water, has a line under it: "The meter did not report from 05.10.2026 to 08.10.2026. When it was back, the whole consumption of
  these days was added, split between them by time." In the view of the days, the bars of these days say "split by time" beside their value. With more than one gap the last is named and the others counted.
- **A meter that is still silent** says there: "The meter has not reported since .... What it measures from then on is added when it is back, so the sum is not final yet."
- `GET /energy/meters/{id}/series` and `GET /infra/water/meters/{id}/series` have `by_time`: the first and the last local day of each gap of a day or more that touches the range and was counted over
  the whole of its time (`services/meter_gaps.py`). A gap after which nobody knows what was used (a lower number, another meter) is not in it: its days are not covered, and say so.
- **"Unusual use" of water** on the day a meter came back: it is told when what was measured since then is unusual by itself, or when all the days of the gap together are above the factor of all their
  ordinary days. When one of these days has nothing to be compared with, the rule is as it was. A day without such a gap is judged as before.
- **The report of the nights** leaves out the quarter hours of such a gap, so a night inside it is "not known", as a night without readings is.

A gap is told from 24 hours, the length from which an electricity bill tells of it (`energy_consumption.LONG_GAP`).

## 3. Bills

Nothing was changed, by the instruction "only the rule that is there". The tests of this row pin the first, the fourth and the fifth line of the table.

## 4. Known limits

- The gaps are found in the kept readings (`energy.raw_retention_days`, 90 days as it comes). An older one has no line.
- A gap of less than 24 hours has no line and is left in the report of the nights, although its split is by time too.
- The page of the consumption of all the water meters, the chart in the card of a customer and the page of a virtual meter have no line. Their sums are whole after a catch-up.
- A virtual meter says "8 of 8" for a month with days that nobody can know (a meter that was replaced without its last reading), beside a marked day. By the decision above a hole in the middle does not
  make a month partial, so this stays.

## 5. For the owner

1. **The energy does not land on one day, as the decision assumed, but is divided over the days of the gap.** a. Leave it: the days are closer to what was used. b. Put it all on the day on which the
   meter came back: that day is very high, and a bill whose end is inside the gap changes. Recommended: a.
2. **A water bill whose end is inside a gap does not say that the split is by time; an electricity bill does.** a. Say it on water too. b. Leave it. Recommended: a, as a row of its own.

## 6. Tests

| File | What |
| --- | --- |
| `tests/test_meter_gap_caught_up_2820.py` | the days and `by_time` of both media, the bills as they were, unusual use of water, the report of the nights |
| `tests/meter-gap-note-2820.spec.ts` | the line and the bars, three sizes, Hebrew and English, electricity and water; the page of a meter in meter control, four sizes |

## 7. What ran

State of 2026-12-25, 02:30. **No test of this row has a result yet.** The runs wait in the ordinary line of the test server, behind 2.81.

| Check | At | Result |
| --- | --- | --- |
| The numbers of part 1: a measurement that is not kept in the repository, on the code before this row (PC) | `3eb50b4b86` | ran to its end; the table is its output |
| The generated types (`scripts/gen_wire_types.py`) | `6b76070bec` | written by the script; `--check` NOT_RUN |
| `test_meter_gap_caught_up_2820` on the new code | | NOT_RUN: cut off on the PC at its limit of ten minutes, without a result |
| The same on the code before this row, to see it fail | | NOT_RUN: cut off in the same way |
| The water alerts, the report of the nights, the store, the meters, the virtual meters and the scans of the sources | | NOT_RUN |
| `meter-gap-note-2820` on both codes, and `meter-card-other-meter-2800` | | NOT_RUN |
| Types of the product and of the tests, ESLint, the unit tests of the screens | | NOT_RUN |
| The pictures of the line under the chart, and the baseline images | | NOT_RUN |

## 8. Release notes

- **עברית:** מונה שהפסיק לדווח לכמה ימים וחזר: מתחת לגרף הצריכה כתוב באילו ימים זה היה, ושהצריכה שלהם הושלמה ומחולקת ביניהם לפי הזמן. כל עוד המונה לא חזר, כתוב שהסכום עוד לא סופי. השלמה כזאת לא
  מפעילה עוד התראה על צריכת מים חריגה, ולא נחשבת צריכת לילה חריגה.
- **English:** A meter that stopped reporting for some days and came back: a line under the consumption chart says which days these were, and that their consumption was added and split between them by
  time. While the meter is still silent, it says that the sum is not final yet. Such a completion no longer raises the alert about unusual water use, and no longer counts as unusual use at night.

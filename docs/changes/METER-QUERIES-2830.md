# METER-QUERIES-2830 - what is asked about every meter, and one read for all of them (a proposal)

Row `METER-QUERIES-2830`, version 2.83. Branch `pilot/METER-QUERIES-2830` on `pilot/METERS-DIAGRAM-ALL-2830`. **No product code changes in this row yet**: it measures, compares and
proposes. The proposed reads live in the tests (`tests/meter_queries_proposed.py`) and are put in only for the length of a comparison. The code of the bills is not touched, and will not be
without a yes to this proposal.

## What is asked today

Known from `METERS-DIAGRAM-ALL-2830`: `GET /energy/control` with 311 meters asks 3,175 questions, about 10 for each meter, in 1.0 to 1.7 s on a busy PC. Those meters had almost no history. From reading the code:

| Question | How often | Where |
| --- | --- | --- |
| Is there a calibration; was the ratio corrected | 2 for each meter, more for one that has them | `energy_calibration.read_segments` |
| The state of the counter | 1 for each meter, each time the statuses are asked (three times on the control page) | `EnergyStore.cursor_info` |
| The sum of the whole quarter hours, and the edges | 2 for each meter and window (three windows on the control page, two on the list) | `EnergyStore._from_intervals` |
| The days that only a daily total is left of | 1 for each meter and window that is not covered to its last second, and 1 more for each of its days: up to 31 for the month | `EnergyStore._fill_restored_days` |
| The names of all the meters | 1 for each bill, and every one of them brings all the meters | `energy_billing.meter_names` |

## The proposal

Step 1, the two pages. The same rows, asked once for all the meters, and the same functions add them. A question about one or two meters stays as it is.

1. One question says which meters have a calibration, and one which have a corrected ratio. Every other meter is read as it is counted, which is what its two questions end with today. A meter that has one goes through the code of today.
2. One question for the state of all the counters.
3. For each window one question for the whole quarter hours, one for the edges, and one for the days that only a daily total is left of.

Step 2, the bills, only with an approval of its own. An automatic pass makes a new reader for each account and reads the names of all the meters again for each one, so that part grows with the square of the building. The names could
be read once for a pass. The readings themselves should stay one bill at a time: every bill is computed as of its own moment, and an account that changed meanwhile waits for the next pass.

Whether a step is worth its risk is for the measurement to say: many short questions are not always the slow part.

## The comparison

`tests/test_meter_queries_2830.py`, on a building with meters of 14 kinds from `METER-READ-SPEED-2790` and two with a corrected ratio (at midnight, and inside a day):

- the control page, the list, and the list with retired meters: the same bytes;
- the whole paper of November for every account, with its notes, history, readings and totals: the same;
- today, the month and yesterday for every meter, at eight moments, a second beside them too, with the statuses: the same.

## Results

| What | Result |
| --- | --- |
| The comparison | NOT_RUN |
| The measurement, 300 meters (`SW_METERS=300`): the control page, the list, 300 bills worked out, the automatic pass, `GET /energy/consumption` for 50 meters | NOT_RUN |

## Found on the way

The list of the electricity meters asks `GET /energy/consumption` for all its meters at once, and the route takes 50 at most. With more meters the answer is a 422 that the page swallows, so the column of the month is empty for all of them.
`GET /energy/meters` already says `month_kwh`, which the page does not use. Found by reading, not reproduced. It belongs to `METERS-LIST-SLOW-2820`, whose author was told.
